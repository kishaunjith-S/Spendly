// Each transaction's ID is made on the phone, so a retried upload can never create a second copy.
import * as Crypto from 'expo-crypto';

export function newId() {
  return Crypto.randomUUID();
}
