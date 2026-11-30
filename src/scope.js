// 記憶範圍：
//   角色的共同設定（套用到這個角色之後開的所有新聊天）：'none' 不帶 | 'copy' 複製帶走 | 'share' 即時共用
//   本視窗的設定（只影響目前這個聊天）：'inherit' 跟隨角色 | 'own' 獨立 | 'share' 即時共用
// 這裡只負責存取設定；實際的帶走／共用在 carry.js。

import { ctx, MODULE } from './util.js';
import { DEFAULTS, getSettings, saveSettings } from './settings.js';

export const SCOPE_KINDS = ['summary', 'characters', 'items', 'promises', 'todos', 'memories'];
export const CHAR_SCOPE_VALUES = ['none', 'copy', 'share'];
export const CHAT_SCOPE_VALUES = ['inherit', 'own', 'share'];

/** 目前角色卡的識別：用頭像檔名（酒館裡角色卡的唯一識別）。 */
export function characterKey() {
    const c = ctx();
    const ch = c?.characters?.[c.characterId];
    return ch?.avatar ?? null;
}

/**
 * 聊天搬到別的酒館後被改了名（酒館導入聊天會換檔名，v0.13.52）：舊的 id 換成現在的 id。
 * 改名紀錄在 characters[頭像].renamed（導入打包檔時認出來的）。沒改過名就原樣回傳。
 */
export function currentChatId(id, avatar = characterKey()) {
    const renamed = avatar ? getSettings().characters?.[avatar]?.renamed : null;
    let cur = id;
    for (let k = 0; renamed && k < 10 && renamed[cur] && renamed[cur] !== cur; k++) cur = renamed[cur];
    return cur;
}

/**
 * 記下聊天改名：{ 舊 id: 新 id }（v0.13.61，使用者要求：從酒館搬到 TT 時聊天改了名，日記記的還是舊名字）。
 * 新 id 是空的＝拿掉那一筆。
 */
export function setChatRenames(map, avatar = characterKey()) {
    if (!avatar) return;
    const all = getSettings().characters;
    const rec = all[avatar] ?? (all[avatar] = {});
    const next = { ...(rec.renamed ?? {}) };
    for (const [from, to] of Object.entries(map ?? {})) {
        if (!from) continue;
        if (to && to !== from) next[from] = to;
        else delete next[from];
    }
    rec.renamed = next;
    saveSettings();
}

/**
 * 主角在酒館裡的頭像網址（v0.13.73，人物卡用）：char＝角色卡的頭像，user＝這個聊天用的 persona 頭像。
 * 找不到就是空字串（畫面上退回名字的首字）。
 */
export function leadAvatar(role) {
    const c = ctx();
    if (role === 'char') {
        const a = c?.characters?.[c?.characterId]?.avatar;
        return a && a !== 'none' ? `/thumbnail?type=avatar&file=${encodeURIComponent(a)}` : '';
    }
    if (role !== 'user') return '';
    const pu = c?.powerUserSettings ?? c?.power_user;
    // 鎖在這個聊天的 persona → 名字對得上的 persona（同名的優先用預設那個）
    let a = c?.chatMetadata?.persona || c?.user_avatar || '';
    if (!a) {
        const names = pu?.personas ?? {};
        const hits = Object.keys(names).filter((k) => names[k] === c?.name1);
        a = hits.includes(pu?.default_persona) ? pu.default_persona : (hits[0] ?? '');
    }
    return a ? `/thumbnail?type=persona&file=${encodeURIComponent(a)}` : '';
}

export function characterName() {
    const c = ctx();
    return c?.characters?.[c.characterId]?.name ?? c?.name2 ?? '';
}

function characterRecord(create) {
    const key = characterKey();
    if (!key) return null;
    const all = getSettings().characters;
    if (!all[key] && create) all[key] = {};
    return all[key] ?? null;
}

/**
 * 系統卡（v0.13.73，使用者回報）：大世界／系統那種沒有固定 {{char}} 的卡。卡名不是一個人，
 * 所以不自動把名字對得上的人物標成 char（手動指定照樣可以）；「從人設填寫」只填 {{user}}。
 * 沒設過就照卡名猜（有「系統、旁白、世界…」這類字）；設過就照設定。
 */
const SYSTEM_GUESS = /系統|系统|旁白|世界|模擬器|模拟器|主持人|說書|说书|narrator|system|simulator|game ?master|\bGM\b|\bRPG\b/i;

export function guessSystemCard(name = characterName()) {
    return SYSTEM_GUESS.test(String(name ?? ''));
}

export function isSystemCard() {
    const rec = characterRecord(false);
    if (typeof rec?.system === 'boolean') return rec.system;
    if (!characterKey()) return false;
    return guessSystemCard();
}

export function setSystemCard(on) {
    const rec = characterRecord(true);
    if (!rec) return;
    rec.system = Boolean(on);
    saveSettings();
}

export function getCharacterScope() {
    const rec = characterRecord(false);
    return { ...DEFAULTS.scope, ...(rec?.scope ?? {}) };
}

export function setCharacterScope(kind, value) {
    if (!SCOPE_KINDS.includes(kind) || !CHAR_SCOPE_VALUES.includes(value)) return;
    const rec = characterRecord(true);
    if (!rec) return;
    rec.scope = { ...getCharacterScope(), [kind]: value };
    saveSettings();
}

function chatRecord(create) {
    const meta = ctx()?.chatMetadata;
    if (!meta) return null;
    if (!meta[MODULE] && create) meta[MODULE] = {};
    return meta[MODULE] ?? null;
}

export function getChatScope() {
    const rec = chatRecord(false);
    const out = {};
    for (const kind of SCOPE_KINDS) {
        const v = rec?.scope?.[kind];
        out[kind] = CHAT_SCOPE_VALUES.includes(v) ? v : 'inherit';
    }
    return out;
}

export function setChatScope(kind, value) {
    if (!SCOPE_KINDS.includes(kind) || !CHAT_SCOPE_VALUES.includes(value)) return;
    const rec = chatRecord(true);
    if (!rec) return;
    rec.scope = { ...getChatScope(), [kind]: value };
    const c = ctx();
    try {
        if (typeof c?.saveMetadataDebounced === 'function') c.saveMetadataDebounced();
        else c?.saveMetadata?.();
    } catch (e) { /* 忽略 */ }
}
