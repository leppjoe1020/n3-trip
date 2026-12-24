// 每個文法標籤在句子裡會留下什麼痕跡。
// 用途一：檢查卡片的標籤和例句對不對得上（只給提醒，有些字很難三句都用同一個文法）。
// 用途二：聽寫的空格裡真的有這個文法，答錯才算進這個弱點。
import type { GrammarTag } from '../data/types.ts';

export const TAG_TRACE: Partial<Record<GrammarTag, RegExp>> = {
  'te-iru': /[てで](い[るたなまて]|る|た|ん|ま)/, 'te-aru': /[てで](あ[るり]|お[くいき])|と[いく]/, 'te-shimau': /[てで]しま|ちゃ[うっい]|じゃ[うっ]|ちま/,
  'te-kuru': /[てで](く[るれ]|き[たてま]|い[くきっ])/, tokoro: /ところ|ばか[りっ]|とこ/, conditional: /[ばと]、|れば|えば|けば|たら|だら|なら/, 'you-ni': /よう[にな]|こと[にが]/,
  'sou-you': /そう|よう|みたい|らしい/, juju: /くれ|もら|あげ|いただ|くださ|やる|やろう/, passive: /れ[るたてまな]/, causative: /[さたらわかまがばな]?せ[るたてまろ]|され/,
  rareru: /[らえけせてねべめれげ]れ|[らえけせてねべめれげ][るたまな]/, wake: /わけ|はず/, made: /まで/, keigo: /[おご][\p{Script=Han}]|いら|伺|申|拝|参|いた|くださ|ござ|存|召|ご覧|なさ/u,
  connective: /のに|ので|から|けど|が、|ところが|そこで|それ/, 'wa-ga': /[はが]/, 'ni-de': /[にで]/,
};

export const showsTag = (tag: GrammarTag, text: string) => TAG_TRACE[tag]?.test(text) ?? false;
