// v3.7 光书：构建插件（scripts/guangshu/vite.mjs）生成的模块——站上写成光书的那些字的笔画
declare module 'virtual:guangshu' {
  import type { KaiChar } from './i18n/guangshu';
  export const KAI: Record<string, KaiChar>;
  /** 收进来的字（排好序） */
  export const KAI_CHARS: string;
  /** Arphic Public License 全文在站上的网址（跟着数据一起发） */
  export const KAI_LICENSE: string;
}
