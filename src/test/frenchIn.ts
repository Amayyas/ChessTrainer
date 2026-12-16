/**
 * French left on a page meant to be read in English: what a reader sees, and
 * what a screen reader says from the attributes below.
 *
 * Two signs, either enough: a letter English does not use, or a word only
 * French does. The typographic apostrophe is not one; English sets it too.
 *
 * Text the page itself marks as French, inside `root`, is not a leak: the
 * language switch names French in French, under `lang="fr"`.
 */
const FRENCH =
  /[àâçéèêëîïôûùüÿœæ]|\b(?:le|la|les|des|du|une|un|vous|votre|vos|pour|avec|sans|dans|est|sont|aux|au|et|ou|sur|pas|ce|cette|mon|ma|mes|de)\b/i

const SPOKEN_ATTRIBUTES = ['aria-label', 'aria-description', 'title', 'alt', 'placeholder']

/** Every piece of text under `root` that reads as French, so a failure names it. */
export function frenchIn(root: Element): string[] {
  const found: string[] = []
  const markedFrench = (element: Element | null) => {
    const marked = element?.closest('[lang]')
    return (
      !!marked && marked !== root && root.contains(marked) && marked.getAttribute('lang') === 'fr'
    )
  }
  const walker = root.ownerDocument.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const text = node.textContent?.trim()
    if (text && FRENCH.test(text) && !markedFrench(node.parentElement)) found.push(text)
  }
  for (const element of [root, ...root.querySelectorAll('*')]) {
    if (markedFrench(element)) continue
    for (const name of SPOKEN_ATTRIBUTES) {
      const value = element.getAttribute(name)
      if (value && FRENCH.test(value)) found.push(`[${name}] ${value}`)
    }
  }
  return found
}
