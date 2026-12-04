import { Body, Button, Container, Head, Heading, Html, Preview, Section, Text } from "@react-email/components"

export type BackInStockEmailProps = { product_title: string; variant_title: string; product_url: string }

export function backInStockEmail({ product_title, variant_title, product_url }: BackInStockEmailProps) {
  return <Html><Head /><Preview>Your requested item is back in stock</Preview>
    <Body style={{ backgroundColor: "#f5f1eb", fontFamily: "sans-serif", padding: "32px" }}>
      <Container style={{ backgroundColor: "white", borderRadius: "24px", padding: "32px" }}>
        <Section style={{ backgroundColor: "#171717", color: "white", padding: "24px", borderRadius: "16px" }}>
          <Text>MEDUSA COMMERCE</Text><Heading>It's back in stock</Heading>
        </Section>
        <Text>{product_title} — {variant_title} is available again.</Text>
        <Button href={product_url} style={{ backgroundColor: "#171717", color: "white", padding: "16px 24px", borderRadius: "24px" }}>View product</Button>
        <Text>Availability can change and stock is not reserved. You requested this one-time alert.</Text>
      </Container>
    </Body></Html>
}
