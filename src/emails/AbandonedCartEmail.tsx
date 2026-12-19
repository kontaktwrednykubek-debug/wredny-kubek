import * as React from "react";
import { Button, Column, Img, Link, Row, Section, Text } from "@react-email/components";
import { EMAIL_COLORS, EmailShell } from "./_shared";

export type AbandonedCartEmailItem = {
  label: string;
  quantity: number;
  unitPriceGr: number;
  imageUrl?: string;
};

function zl(gr: number) {
  return `${(gr / 100).toFixed(2).replace(".", ",")} zł`;
}

/** Przypomnienie o porzuconym koszyku (jedno, za zgodą klienta). */
export function AbandonedCartEmail({
  logoUrl,
  items,
  totalGr,
  cartUrl,
  unsubscribeUrl,
}: {
  logoUrl: string;
  items: AbandonedCartEmailItem[];
  totalGr: number;
  cartUrl: string;
  unsubscribeUrl: string;
}) {
  return (
    <EmailShell
      preview="Twój kubek wciąż czeka w koszyku. Dokończ zamówienie jednym kliknięciem."
      logoUrl={logoUrl}
      subtitle="Twój koszyk czeka"
    >
      <Section
        style={{
          backgroundColor: EMAIL_COLORS.card,
          border: `1px solid ${EMAIL_COLORS.border}`,
          borderRadius: "12px",
          padding: "24px",
        }}
      >
        <Text style={{ color: EMAIL_COLORS.text, fontSize: "20px", fontWeight: "bold", margin: "0 0 8px 0" }}>
          Hej, coś Ci uciekło! ☕
        </Text>
        <Text style={{ color: EMAIL_COLORS.muted, fontSize: "14px", lineHeight: "1.6", margin: "0 0 20px 0" }}>
          Zostawiłeś w koszyku kubki z charakterem. Nie obrażają się (jeszcze), ale tęsknią. Kliknij poniżej, a koszyk
          wróci — z aktualnymi cenami i tylko z tym, co nadal jest dostępne.
        </Text>

        {items.map((it, i) => (
          <Row key={i} style={{ borderTop: `1px solid ${EMAIL_COLORS.border}`, padding: "12px 0" }}>
            <Column style={{ width: "64px", verticalAlign: "middle" }}>
              {it.imageUrl ? (
                <Img src={it.imageUrl} alt="" width="56" height="56" style={{ borderRadius: "8px", objectFit: "cover" }} />
              ) : null}
            </Column>
            <Column style={{ verticalAlign: "middle", paddingLeft: "8px" }}>
              <Text style={{ color: EMAIL_COLORS.text, fontSize: "14px", margin: 0 }}>{it.label}</Text>
              <Text style={{ color: EMAIL_COLORS.muted, fontSize: "12px", margin: "2px 0 0 0" }}>
                {it.quantity} szt. × {zl(it.unitPriceGr)}
              </Text>
            </Column>
          </Row>
        ))}

        <Text
          style={{
            color: EMAIL_COLORS.text,
            fontSize: "16px",
            fontWeight: "bold",
            textAlign: "right",
            borderTop: `1px solid ${EMAIL_COLORS.border}`,
            paddingTop: "12px",
            margin: "0 0 20px 0",
          }}
        >
          Razem: {zl(totalGr)}
        </Text>

        <Section style={{ textAlign: "center" }}>
          <Button
            href={cartUrl}
            style={{
              backgroundColor: EMAIL_COLORS.primary,
              color: "#0f0f0f",
              fontWeight: "bold",
              fontSize: "15px",
              borderRadius: "999px",
              padding: "14px 28px",
              textDecoration: "none",
            }}
          >
            Wracam do koszyka
          </Button>
        </Section>
      </Section>

      <Text style={{ color: EMAIL_COLORS.muted, fontSize: "11px", textAlign: "center", margin: "16px 0 0 0" }}>
        Dostajesz tę wiadomość, bo zostawiłeś produkty w koszyku w sklepie wrednykubek.pl. Przypominamy
        najwyżej raz w miesiącu.{" "}
        <Link href={unsubscribeUrl} style={{ color: EMAIL_COLORS.muted, textDecoration: "underline" }}>
          Wypisz mnie z przypomnień
        </Link>
      </Text>
    </EmailShell>
  );
}
