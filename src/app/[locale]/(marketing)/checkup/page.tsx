import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { ServerCheckup } from "@/components/checkup/ServerCheckup";
import type { Locale } from "@/i18n/config";
import { DEFAULT_OG_IMAGE, defaultOgImages, pageAlternates, publicPageRobots } from "@/lib/seo-meta";
import styles from "../Diagnostics.module.css";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: Locale }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "checkup.meta" });
  const title = t("title");
  const description = t("description");

  return {
    title,
    description,
    alternates: pageAlternates(locale, "/checkup"),
    robots: publicPageRobots(locale, "/checkup"),
    openGraph: { title, description, images: defaultOgImages(title) },
    twitter: { card: "summary_large_image", images: [DEFAULT_OG_IMAGE] },
  };
}

export default async function CheckupPage({
  params,
}: {
  params: Promise<{ locale: Locale }>;
}) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "checkup" });

  return (
    <div className={styles.page}>
      <main id="main-content" className={styles.main}>
        <section className={styles.checkupIntro}>
          <div className={styles.checkupWrap}>
            <p className={styles.eyebrow}>{t("eyebrow")}</p>
            <h1 className={styles.checkupTitle}>{t("title")}</h1>
            <p className={styles.checkupBody}>{t("body")}</p>
            <p className={styles.checkupTrust}>{t("trust")}</p>
          </div>
        </section>

        <section className={styles.checkupStage}>
          <div className={styles.checkupShell}>
            <ServerCheckup />
          </div>
        </section>
      </main>
    </div>
  );
}
