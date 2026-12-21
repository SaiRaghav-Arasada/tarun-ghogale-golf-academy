#!/usr/bin/env bash
set -euo pipefail

project=${1:?Usage: bash scripts/deploy-gcp.sh PROJECT_ID}
region=${ACADEMY_REGION:-asia-south1}
inbox=${ENQUIRY_EMAIL_TO:-satwik.kuppili@gmail.com}
sender=${SMTP_USER:-$inbox}
database=golf-academy
website=golf-academy
mailer=golf-academy-email
secret=golf-academy-smtp-password
settings_secret=golf-academy-settings-key

cd "$(dirname "$0")/.."

if [[ $(gcloud billing projects describe "$project" --format='value(billingEnabled)') != True ]]; then
  echo "Active Cloud Billing is required for project $project." >&2
  exit 1
fi

gcloud services enable run.googleapis.com cloudbuild.googleapis.com artifactregistry.googleapis.com \
  firestore.googleapis.com secretmanager.googleapis.com cloudscheduler.googleapis.com iam.googleapis.com \
  calendar-json.googleapis.com \
  --project="$project"

if ! gcloud secrets versions describe latest --secret="$secret" --project="$project" \
  --format='value(state)' | grep -qx ENABLED; then
  echo "Create an enabled version of $secret in Secret Manager before deploying." >&2
  exit 1
fi

if ! gcloud firestore databases describe --database="$database" --project="$project" >/dev/null 2>&1; then
  gcloud firestore databases create --database="$database" --location="$region" \
    --type=firestore-native --delete-protection --project="$project"
fi

ensure_account() {
  local name=$1
  local address="$name@$project.iam.gserviceaccount.com"
  if ! gcloud iam service-accounts describe "$address" --project="$project" >/dev/null 2>&1; then
    gcloud iam service-accounts create "$name" --project="$project" >&2
  fi
  printf '%s\n' "$address"
}

web_account=$(ensure_account golf-academy-web)
mail_account=$(ensure_account golf-academy-mail)
build_account=$(ensure_account golf-academy-build)
scheduler_account=$(ensure_account golf-academy-scheduler)

for account in "$web_account" "$mail_account"; do
  gcloud projects add-iam-policy-binding "$project" --member="serviceAccount:$account" \
    --role=roles/datastore.user \
    --condition="expression=resource.name==\"projects/$project/databases/$database\",title=golf_academy_database" \
    --quiet >/dev/null
done
if ! gcloud secrets describe "$settings_secret" --project="$project" >/dev/null 2>&1; then
  openssl rand -base64 32 | tr -d '\n' | gcloud secrets create "$settings_secret" \
    --replication-policy=automatic --data-file=- --project="$project" --quiet
fi
for account in "$web_account" "$mail_account"; do
  gcloud secrets add-iam-policy-binding "$settings_secret" --project="$project" \
    --member="serviceAccount:$account" --role=roles/secretmanager.secretAccessor --quiet >/dev/null
done
gcloud projects add-iam-policy-binding "$project" --member="serviceAccount:$build_account" \
  --role=roles/run.builder --condition=None --quiet >/dev/null
gcloud secrets add-iam-policy-binding "$secret" --project="$project" \
  --member="serviceAccount:$mail_account" --role=roles/secretmanager.secretAccessor --quiet >/dev/null

run_options=(--project="$project" --region="$region" --quiet --min=0 --max=3 --cpu=1 --memory=512Mi)
database_env="ACADEMY_FIRESTORE_DATABASE=$database"
gcloud run deploy "$website" "${run_options[@]}" --source=. --service-account="$web_account" \
  --build-service-account="projects/$project/serviceAccounts/$build_account" --update-env-vars="$database_env" \
  --update-secrets="ACADEMY_SETTINGS_KEY=$settings_secret:latest"

revision=$(gcloud run services describe "$website" "${run_options[@]:0:2}" --format='value(status.latestReadyRevisionName)')
image=$(gcloud run revisions describe "$revision" "${run_options[@]:0:2}" --format='value(status.imageDigest)')
if [[ -z $image ]]; then
  echo "Cannot determine the deployed website image." >&2
  exit 1
fi
gcloud run deploy "$mailer" "${run_options[@]}" --image="$image" --service-account="$mail_account" \
  --command=node --args=server/cloud-email.mjs --invoker-iam-check --no-allow-unauthenticated \
  --set-env-vars="$database_env,ENQUIRY_EMAIL_TO=$inbox,SMTP_HOST=smtp.gmail.com,SMTP_PORT=587,SMTP_USER=$sender" \
  --set-secrets="SMTP_PASSWORD=$secret:latest,ACADEMY_SETTINGS_KEY=$settings_secret:latest"
gcloud run services add-iam-policy-binding "$mailer" "${run_options[@]:0:2}" \
  --member="serviceAccount:$scheduler_account" --role=roles/run.invoker --quiet >/dev/null

mail_url=$(gcloud run services describe "$mailer" "${run_options[@]:0:2}" --format='value(status.url)')
schedule_options=(--project="$project" --location="$region")
action=create
if gcloud scheduler jobs describe "$mailer" "${schedule_options[@]}" >/dev/null 2>&1; then
  action=update
fi
gcloud scheduler jobs "$action" http "$mailer" "${schedule_options[@]}" --schedule='* * * * *' \
  --uri="$mail_url/deliver" --http-method=POST --oidc-service-account-email="$scheduler_account" \
  --oidc-token-audience="$mail_url" --time-zone=Asia/Kolkata --attempt-deadline=60s

gcloud run services update "$website" "${run_options[@]:0:2}" --no-invoker-iam-check --quiet
gcloud run services describe "$website" "${run_options[@]:0:2}" --format='value(status.url)'
