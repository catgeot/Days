const BOLD_MARKDOWN_LINK_RE = /\[[^\]\n]+\]\([^)\n]+\)/;

/** micromark bold — 괄호가 있으면 `(` `)` 앞에 `\\`가 없을 때만 이스케이프 */
export function escapeMicromarkBoldParentheses(markdown) {
  let out = String(markdown ?? '').replace(
    /\*\*([^*\n]*?\([^)\n]*?\)[^*\n]*?)\*\*/g,
    (full, inner) => {
      // `**[텍스트](URL)**` 링크 괄호를 이스케이프하면 생 마크다운이 남는다.
      if (BOLD_MARKDOWN_LINK_RE.test(inner)) return full;
      const escaped = String(inner).replace(/(?<!\\)\(/g, '\\(').replace(/(?<!\\)\)/g, '\\)');
      return `**${escaped}**`;
    },
  );
  out = out.replace(
    /\*\*((?:\\.|[^*\\\n])+)\*\*(?=[\p{Script=Hangul}])/gu,
    (full, inner) =>
      /[\(\\]/.test(inner) || /[a-zA-Z0-9]/.test(inner) ? `${full} ` : full,
  );
  return out;
}
