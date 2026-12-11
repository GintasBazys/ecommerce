// The store's wordmark as real text, so it shows with images off and in clients that block SVG (the
// storefront's logo.svg). Colours match the logo.
export function BrandWordmark() {
  return (
    <div style={{ fontFamily: "Arial, Helvetica, sans-serif" }}>
      <div style={{ color: "#152238", fontSize: "18px", fontWeight: 700, letterSpacing: "2px", lineHeight: "20px" }}>MEDUSA</div>
      <div style={{ color: "#8b5a22", fontSize: "9px", fontWeight: 700, letterSpacing: "3px", lineHeight: "12px" }}>COMMERCE</div>
    </div>
  )
}
