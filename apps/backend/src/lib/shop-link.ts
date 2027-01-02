import { isHttpUrl } from "./http-url";

// Links staff put on the storefront: a path ("/special-offers") or an absolute http(s) URL. Browsers read "//" and
// "/\\" as the start of another site's address. Checked when a link is saved, and again when a store route returns it,
// because translated links are saved by Medusa's own routes.
export function isShopLink(value: string): boolean {
  return /^\/(?![/\\])/.test(value) || isHttpUrl(value);
}
