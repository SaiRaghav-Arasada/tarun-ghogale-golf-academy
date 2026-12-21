import {
  createCipheriv, createDecipheriv, createHash, randomBytes, randomInt, scrypt, timingSafeEqual
} from 'node:crypto';
import { promisify } from 'node:util';

export const ownerEmail = 'satwik.kuppili@gmail.com';
const sessionLifetime = 8 * 60 * 60 * 1000;
const codeLifetime = 12 * 60 * 1000;
const minute = 60_000;
const derive = promisify(scrypt);
const digest = value => createHash('sha256').update(value).digest('hex');

export function readSettingsKey(encoded) {
  if (!encoded || !/^[A-Za-z0-9+/]{43}=$/.test(encoded)) return null;
  const key = Buffer.from(encoded, 'base64');
  return key.length === 32 ? key : null;
}

export function seal(key, value, context) {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, iv).setAAD(Buffer.from(context));
  const ciphertext = Buffer.concat([cipher.update(value, 'utf8'), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), ciphertext]).toString('base64');
}

export function unseal(key, value, context) {
  const bytes = Buffer.from(value, 'base64');
  const cipher = createDecipheriv('aes-256-gcm', key, bytes.subarray(0, 12))
    .setAAD(Buffer.from(context)).setAuthTag(bytes.subarray(12, 28));
  return Buffer.concat([cipher.update(bytes.subarray(28)), cipher.final()]).toString('utf8');
}

export function validStaffPassword(password) {
  return typeof password === 'string' && password.length >= 15 && password.length <= 128;
}

async function hashStaffPassword(password) {
  const salt = randomBytes(16);
  const key = await derive(password, salt, 64, { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 });
  return salt.toString('hex') + ':' + key.toString('hex');
}

function cookie(token, maxAge, secure) {
  return `academy_session=${token}; Path=/api/staff; HttpOnly; SameSite=Strict; Max-Age=${maxAge}${secure ? '; Secure' : ''}`;
}

export function createStaffAuth(records, key, secure) {
  async function session(email, version) {
    const token = randomBytes(32).toString('base64url');
    await records.change('sessions', digest(token), () => ({
      value: { email, version, expires: Date.now() + sessionLifetime }
    }));
    return cookie(token, sessionLifetime / 1000, secure);
  }

  const sessionId = request => {
    const token = request.headers.get('cookie')?.match(/(?:^|;\s*)academy_session=([\w-]{43})(?:;|$)/)?.[1];
    return token ? digest(token) : null;
  };

  return {
    async requestAccess(email, name, reason) {
      const now = Date.now();
      const window = email === ownerEmail || await records.change('access', 'signup-rate', prior => {
        const count = prior?.until > now ? prior.count : 0;
        return count >= 40 ? { result: false }
          : { value: { count: count + 1, until: count ? prior.until : now + 60 * minute }, result: true };
      });
      if (!window) return;
      await records.change('staff', email, prior => {
        if (prior?.status && prior.status !== 'verifying' && !prior.resetPending) return {};
        if (prior?.nextRequest > now) return {};
        if (prior?.expires > now) {
          if (prior.attempts >= 6) return {};
          return { value: { ...prior, mailAt: now, nextRequest: now + 2 * minute } };
        }
        const code = randomInt(0, 100_000_000).toString().padStart(8, '0');
        const base = prior?.resetPending ? prior : { name, reason, status: 'verifying', enabled: false, requestedAt: now };
        return { value: { ...base, code: seal(key, code, 'enrollment:' + email),
          attempts: 0, expires: now + codeLifetime, mailType: base.resetPending ? 'reset' : 'verify',
          mailAt: now, nextRequest: now + 2 * minute } };
      });
    },
    async verifyAccess(email, code, password) {
      if (typeof code !== 'string' || !/^\d{8}$/.test(code) || !validStaffPassword(password)) return false;
      const prior = await records.get('staff', email);
      if ((!prior?.resetPending && prior?.status !== 'verifying') || !prior?.code || prior.expires <= Date.now() || prior.attempts >= 6) return false;
      const correct = timingSafeEqual(Buffer.from(code), Buffer.from(unseal(key, prior.code, 'enrollment:' + email)));
      if (!correct) {
        await records.change('staff', email, current => current?.code === prior.code
          ? { value: { ...current, attempts: current.attempts + 1 } } : {});
        return false;
      }
      const passwordHash = await hashStaffPassword(password);
      return records.change('staff', email, current => {
        if (current?.code !== prior.code || current.expires <= Date.now() || current.attempts >= 6) return {};
        const now = Date.now();
        const reset = current.resetPending === true;
        const enabled = reset || email === ownerEmail;
        return { value: {
          name: current.name, reason: current.reason, requestedAt: current.requestedAt, verifiedAt: current.verifiedAt ?? now,
          passwordHash, version: randomBytes(16).toString('hex'), power: Boolean(current.power),
          decidedBy: current.decidedBy ?? null, decidedAt: current.decidedAt ?? null,
          status: enabled ? 'active' : 'pending', enabled, ...(enabled ? {} : { mailType: 'review', mailAt: now })
        }, result: enabled ? 'active' : 'pending' };
      });
    },
    resetStaffRecord(email, prior) {
      const now = Date.now();
      const code = randomInt(0, 100_000_000).toString().padStart(8, '0');
      return { ...prior, enabled: false, resetPending: true, code: seal(key, code, 'enrollment:' + email),
        attempts: 0, expires: now + codeLifetime, mailType: 'reset', mailAt: now, nextRequest: now + 2 * minute };
    },
    async deliverAccessMail(send) {
      const due = await records.dueStaffMail(Date.now());
      for (const candidate of due) {
        const queued = await records.change('staff', candidate.id, prior => {
          if (!prior?.mailType || prior.mailAt > Date.now()) return {};
          if (prior.mailType !== 'review' && prior.expires <= Date.now()) {
            const { mailType, mailAt, code, ...expired } = prior;
            return { value: expired };
          }
          return { value: { ...prior, mailAt: Date.now() + minute }, result: prior };
        });
        if (!queued) continue;
        try {
          const code = queued.mailType !== 'review' ? unseal(key, queued.code, 'enrollment:' + candidate.id) : null;
          await send(candidate.id, code, queued.mailType);
          await records.change('staff', candidate.id, current => {
            if (current?.mailType !== queued.mailType || current.code !== queued.code ||
                current.verifiedAt !== queued.verifiedAt || current.nextRequest !== queued.nextRequest) return {};
            const { mailType, mailAt, ...other } = current;
            return { value: other };
          });
        } catch {
          console.error('An academy access email will be retried.');
        }
      }
    },
    async signIn(email, password) {
      if (!validStaffPassword(password)) return null;
      const account = await records.change('staff', email, prior => {
        if (!prior?.enabled) return {};
        const now = Date.now();
        const attempts = prior.attemptUntil > now ? prior.attempts : 0;
        if (attempts >= 8) return {};
        return { value: { ...prior, attempts: attempts + 1, attemptUntil: now + 10 * minute }, result: prior };
      });
      if (!account) return null;
      const [salt, expected] = account.passwordHash.split(':');
      const candidate = await derive(password, Buffer.from(salt, 'hex'), 64, { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 });
      if (!timingSafeEqual(candidate, Buffer.from(expected, 'hex'))) return null;
      const accepted = await records.change('staff', email, prior => prior?.enabled && prior.version === account.version
        ? { value: { ...prior, attempts: 0, attemptUntil: 0 }, result: true } : {});
      return accepted ? session(email, account.version) : null;
    },
    sessionId,
    current(request) { return this.currentSession(sessionId(request)); },
    async currentSession(id) {
      if (!id) return null;
      const session = await records.get('sessions', id);
      if (!session || session.expires <= Date.now()) return null;
      const account = await records.get('staff', session.email);
      return account?.enabled && account.version === session.version ? { email: session.email, owner: session.email === ownerEmail, power: session.email === ownerEmail || account.power === true } : null;
    },
    async signOut(request) {
      const id = sessionId(request);
      if (id) await records.change('sessions', id, () => ({ value: null }));
      return cookie('', 0, secure);
    }
  };
}
