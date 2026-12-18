import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes } from "node:crypto";

export const launchGames = [
  "Even or Odd", "Spin the Bottle", "Lucky Spin", "Coin Flip", "High or Low", "Mystery Boxes",
  "Safe Tiles", "Target Dice", "Hot Seat Draw", "Color Drop",
] as const;
export type LaunchGame = typeof launchGames[number];

export type GameSelection = "EVEN" | "ODD" | "HEADS" | "TAILS" | "HIGH" | "LOW" | "BOX_1" | "BOX_2" | "BOX_3" | "BOX_4" | "BOX_5" | "TILE_1" | "TILE_2" | "TILE_3" | "TILE_4" | "TILE_5" | "TILE_6" | "TILE_7" | "TILE_8" | "TILE_9" | "DICE_2" | "DICE_3" | "DICE_4" | "DICE_5" | "DICE_6" | "DICE_7" | "DICE_8" | "DICE_9" | "DICE_10" | "DICE_11" | "DICE_12" | "SEAT_1" | "SEAT_2" | "SEAT_3" | "SEAT_4" | "SEAT_5" | "SEAT_6" | "SEAT_7" | "SEAT_8" | "RED" | "BLUE" | "YELLOW" | "GREEN";

const bottleSeats = ["Seat 1", "Seat 2", "Seat 3", "Seat 4", "Seat 5", "Seat 6", "Seat 7", "Seat 8"] as const;
// Ten weighted slices. The 94.25% theoretical return is a design target only;
// this release awards demo XP and has no stake, cash value, or monetary payout.
const luckySlices = [
  { label: "0x", weight: 27, points: 0 },
  { label: "0.5x", weight: 20, points: 5 },
  { label: "0.75x", weight: 15, points: 8 },
  { label: "1x", weight: 8, points: 10 },
  { label: "1.2x", weight: 10, points: 12 },
  { label: "1.5x", weight: 8, points: 15 },
  { label: "2x", weight: 6, points: 20 },
  { label: "3x", weight: 3, points: 30 },
  { label: "5x", weight: 2, points: 50 },
  { label: "10x", weight: 1, points: 100 },
] as const;
const luckyWeightTotal = luckySlices.reduce((sum, slice) => sum + slice.weight, 0);
const colors = ["RED", "BLUE", "YELLOW", "GREEN"] as const;
const hotSeatPrompts = [
  "Tell the room about a moment that made you proud.",
  "Give a 15-second pitch for your favourite hobby.",
  "Name one goal you want to complete this month.",
  "Share the best advice someone has given you.",
  "Describe your perfect day in three sentences.",
  "Give the room a quick motivational message.",
  "Name a challenge you overcame recently.",
  "Tell a funny, harmless story about yourself.",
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
  if (/^[a-f0-9]{64}$/i.test(encryptedSeed)) return encryptedSeed;
  const [version, ivHex, tagHex, ciphertextHex] = encryptedSeed.split(".");
  if (version !== "v1" || !ivHex || !tagHex || !ciphertextHex) throw new Error("Invalid encrypted server seed.");
  const decipher = createDecipheriv("aes-256-gcm", seedEncryptionKey(), Buffer.from(ivHex, "hex"));
  decipher.setAuthTag(Buffer.from(tagHex, "hex"));
  return Buffer.concat([decipher.update(Buffer.from(ciphertextHex, "hex")), decipher.final()]).toString("utf8");
}
export function hashServerSeed(serverSeed: string): string {
  return createHash("sha256").update(serverSeed, "utf8").digest("hex");
}
function fairIndex(serverSeed:string,clientSeed:string,nonce:number,game:LaunchGame,range:number){
  const space=2**32, limit=space-(space%range);
  for(let counter=0;counter<128;counter++){
    const digest=createHmac("sha256",serverSeed).update(`${clientSeed}:${nonce}:${game}:${counter}`,"utf8").digest("hex");
    const value=Number.parseInt(digest.slice(0,8),16);
    if(value<limit)return {index:value%range,digest};
  }
  throw new Error("Unable to derive an unbiased game result.");
}
const validSelections:Record<LaunchGame,readonly string[]> = {
  "Even or Odd":["EVEN","ODD"],
  "Spin the Bottle":[],
  "Lucky Spin":[],
  "Coin Flip":["HEADS","TAILS"],
  "High or Low":["HIGH","LOW"],
  "Mystery Boxes":["BOX_1","BOX_2","BOX_3","BOX_4","BOX_5"],
  "Safe Tiles":["TILE_1","TILE_2","TILE_3","TILE_4","TILE_5","TILE_6","TILE_7","TILE_8","TILE_9"],
  "Target Dice":["DICE_2","DICE_3","DICE_4","DICE_5","DICE_6","DICE_7","DICE_8","DICE_9","DICE_10","DICE_11","DICE_12"],
  "Hot Seat Draw":["SEAT_1","SEAT_2","SEAT_3","SEAT_4","SEAT_5","SEAT_6","SEAT_7","SEAT_8"],
  "Color Drop":["RED","BLUE","YELLOW","GREEN"],
};
export function getGameSelections(game:LaunchGame){return validSelections[game];}

export function resolveCommittedRound(input: {
  game: LaunchGame; selection?: string; serverSeed: string; clientSeed: string; nonce: number;
}) {
  const selection=input.selection??null;
  if(!validSelections[input.game].includes(selection??"") && validSelections[input.game].length>0) throw new Error("Choose a valid option for this game.");
  if(validSelections[input.game].length===0 && selection!==null) throw new Error("This game does not accept a player selection.");
  if(input.game==="Even or Odd"){
    const {index,digest}=fairIndex(input.serverSeed,input.clientSeed,input.nonce,input.game,100);
    const number=index+1, actual=number%2===0?"EVEN":"ODD", correct=actual===selection;
    return {digest,selection,outcome:`The number was ${number} (${actual}). ${correct?"Correct call — 10 experience points.":"Not this round — try again."}`,points:correct?10:0};
  }
  if(input.game==="Lucky Spin"){
    const {index,digest}=fairIndex(input.serverSeed,input.clientSeed,input.nonce,input.game,luckyWeightTotal);
    let cursor=0;const prize=luckySlices.find(slice=>{cursor+=slice.weight;return index<cursor;})??luckySlices[0];
    return {digest,selection:null,outcome:`The wheel landed on ${prize.label}. Demo reward: ${prize.points} XP.`,points:prize.points};
  }
  if(input.game==="Spin the Bottle"){
    const {index,digest}=fairIndex(input.serverSeed,input.clientSeed,input.nonce,input.game,bottleSeats.length);
    const seat=bottleSeats[index];
    return {digest,selection:null,outcome:`The bottle stopped at ${seat}. The selected seat is ${index+1} of ${bottleSeats.length}.`,points:0};
  }
  if(input.game==="Coin Flip"){
    const {index,digest}=fairIndex(input.serverSeed,input.clientSeed,input.nonce,input.game,2);
    const landed=index===0?"HEADS":"TAILS", correct=selection===landed;
    return {digest,selection,outcome:`The coin landed on ${landed}. ${correct?"Correct call — 10 experience points.":"Not this flip."}`,points:correct?10:0};
  }
  if(input.game==="High or Low"){
    const {index,digest}=fairIndex(input.serverSeed,input.clientSeed,input.nonce,input.game,13);
    const value=index+1, actual=value>=8?"HIGH":value<=6?"LOW":"PUSH", correct=actual===selection;
    return {digest,selection,outcome:`The card was ${value}. ${actual==="PUSH"?"Seven is a push.":correct?"Correct prediction — 15 experience points.":"Not this time."}`,points:correct?15:0};
  }
  if(input.game==="Mystery Boxes"){
    const {index,digest}=fairIndex(input.serverSeed,input.clientSeed,input.nonce,input.game,5);
    const chosen=Number(selection!.slice(4)), won=chosen===index+1;
    return {digest,selection,outcome:`You opened Box ${chosen}. The reward box was Box ${index+1}; ${won?"you found it!":"not this one."}`,points:won?25:0};
  }
  if(input.game==="Safe Tiles"){
    const {index,digest}=fairIndex(input.serverSeed,input.clientSeed,input.nonce,input.game,9);
    const chosen=Number(selection!.slice(5)), safe=chosen!==index+1;
    return {digest,selection,outcome:`Tile ${chosen} was ${safe?"safe":"the trap tile"}.`,points:safe?10:0};
  }
  if(input.game==="Target Dice"){
    const {index,digest}=fairIndex(input.serverSeed,input.clientSeed,input.nonce,input.game,36);
    const first=Math.floor(index/6)+1, second=index%6+1, total=first+second, target=Number(selection!.slice(5));
    const points=total===target?25:Math.abs(total-target)===1?5:0;
    return {digest,selection,outcome:`The dice rolled ${first} + ${second} = ${total}. ${points===25?"Exact hit!":points===5?"One away — close!":"Target missed."}`,points};
  }
  if(input.game==="Hot Seat Draw"){
    const {index,digest}=fairIndex(input.serverSeed,input.clientSeed,input.nonce,input.game,hotSeatPrompts.length);
    const chosen=Number(selection!.slice(5)), picked=chosen===index+1;
    return {digest,selection,outcome:`Seat ${index+1} is in the hot seat. ${picked?hotSeatPrompts[index]:"You picked a different seat."}`,points:picked?15:0};
  }
  const {index,digest}=fairIndex(input.serverSeed,input.clientSeed,input.nonce,input.game,colors.length);
  const chosen=selection!, landed=colors[index], points=chosen===landed?20:0;
  return {digest,selection,outcome:`The drop landed on ${landed}. ${points?"Perfect match — 20 experience points.":"Colour missed."}`,points};
}
