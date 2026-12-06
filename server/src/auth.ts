import {createHash, randomBytes, scryptSync, timingSafeEqual} from 'node:crypto';
export function passwordHash(password:string, salt = randomBytes(16).toString('hex')) {
  return salt + ':' + scryptSync(password,salt,64).toString('hex');
}
export function verifyPassword(password:string, hash:string) {
  return timingSafeEqual(Buffer.from(hash),Buffer.from(passwordHash(password,hash.split(':')[0])));
}
export const tokenHash = (token:string) => createHash('sha256').update(token).digest('hex');
