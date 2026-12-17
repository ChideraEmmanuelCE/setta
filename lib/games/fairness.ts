import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes } from "node:crypto";

export type LaunchGame = "Even or Odd" | "Spin the Bottle" | "Lucky Spin";

const socialPrompts = [
  "Give someone in the room a genuine compliment.",
  "Name a song that matches your mood right now.",
  "Tell the group about a small win from this week.",
  "Describe your dream weekend in ten seconds.",
  "Share one skill you wish you could master instantly.",
  "Give your best sports commentator introduction.",
  "Name a film you think everyone should watch.",
  "Tell a short story about an unexpected good moment.",
];

const wheel = [
  { label: "No points this time", points: 0 },
  { label: "5 experience points", points: 5 },
  { label: "10 experience points", points: 10 },
  { label: "15 experience points", points: 15 },
  { label: "25 experience points", points: 25 },
];


function seedEncryptionKey(): Buffer {
  const material = process.env.SETTA_SEED_ENCRYPTION_KEY || process.env.AUTH_SECRET;
  if (!material) throw new Error("Set SETTA_SEED_ENCRYPTION_KEY or AUTH_SECRET before enabling committed game rounds.");
  return createHash("sha256").update(material, "utf8").digest();
}

export function encryptServerSeed(serverSeed: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", seedEncryptionKey(), iv);
  const ciphertext = Buffer.concat([cipher.update(serverSeed, "utf8"), cipher.final()]);
  return `v1.${iv.toString("hex")}.${cipher.getAuthTag().toString("hex")}.${ciphertext.toString("hex")}`;
}

export function decryptServerSeed(encryptedSeed: string): string {
  // Backward compatibility for pre-encryption preview rounds.
  if (/^[a-f0-9]{64}$/i.test(encryptedSeed)) return encryptedSeed;
  const [version, ivHex, tagHex, ciphertextHex] = encryptedSeed.split(".");
  if (version !== "v1" || !ivHex || !tagHex || !ciphertextHex) throw new Error("Invalid encrypted server seed.");
  const decipher = createDecipheriv("aes-256-gcm", seedEncryptionKey(), Buffer.from(ivHex, "hex"));
  decipher.setAuthTag(Buffer.from(tagHex, "hex"));
  return Buffer.concat([
    decipher.update(Buffer.from(ciphertextHex, "hex")),
    decipher.final(),
  ]).toString("utf8");
}

export function hashServerSeed(serverSeed: string): string {
  return createHash("sha256").update(serverSeed, "utf8").digest("hex");
}

function fairIndex(serverSeed:string,clientSeed:string,nonce:number,game:LaunchGame,range:number){
  const space=2**32;
  const limit=space-(space%range);
  for(let counter=0;counter<128;counter++){
    const digest=createHmac("sha256",serverSeed)
      .update(`${clientSeed}:${nonce}:${game}:${counter}`,"utf8")
      .digest("hex");
    const value=Number.parseInt(digest.slice(0,8),16);
    if(value<limit)return {index:value%range,digest};
  }
  throw new Error("Unable to derive an unbiased game result.");
}

export function resolveCommittedRound(input: {
  game: LaunchGame;
  selection?: "EVEN" | "ODD";
  serverSeed: string;
  clientSeed: string;
  nonce: number;
}) {
  if(input.game==="Even or Odd"){
    const {index,digest}=fairIndex(input.serverSeed,input.clientSeed,input.nonce,input.game,100);
    const number=index+1;
    const actual=number%2===0?"EVEN":"ODD";
    const correct=actual===input.selection;
    return {digest,selection:input.selection??null,outcome:`The number was ${number} (${actual}). ${correct?"Correct call — 10 experience points.":"Not this round — try again."}`,points:correct?10:0};
  }
  if(input.game==="Lucky Spin"){
    const {index,digest}=fairIndex(input.serverSeed,input.clientSeed,input.nonce,input.game,wheel.length);
    const prize=wheel[index];
    return {digest,selection:null,outcome:`The wheel landed on: ${prize.label}.`,points:prize.points};
  }
  const {index,digest}=fairIndex(input.serverSeed,input.clientSeed,input.nonce,input.game,socialPrompts.length);
  return {digest,selection:null,outcome:socialPrompts[index],points:0};
}
