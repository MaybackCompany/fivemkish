import { getTranslations } from "next-intl/server";

export async function CommunityAuthority() {
  const t = await getTranslations("landingV3.proof");

  return (
    <section id="community" className="lv3-section lv3-community" aria-labelledby="lv3-community-title">
      <div className="wrap">
        <div className="lv3-why">
          <div>
            <p className="lv3-eyebrow">{t("why.eyebrow")}</p>
            <h2 id="lv3-community-title">{t("why.title")}</h2>
            <p>{t("why.body")}</p>
          </div>
          <dl>
            {["direction", "context", "access"].map((key) => (
              <div key={key}>
                <dt>{t(`why.items.${key}.title`)}</dt>
                <dd>{t(`why.items.${key}.body`)}</dd>
              </div>
            ))}
          </dl>
          <strong>{t("why.vision")}</strong>
        </div>
      </div>
    </section>
  );
}
