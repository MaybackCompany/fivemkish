export const dynamic = "force-dynamic";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/permissions";

// Blog OS Settings: one real row (id "default") the public blog reads for
// identity + SEO templates. Saved via a server action; no client JS needed.

async function getSettings() {
  return db.blogSettings.upsert({
    where: { id: "default" },
    create: { id: "default" },
    update: {},
  });
}

async function saveSettings(formData: FormData) {
  "use server";
  const session = await requireAdmin();
  if (!session) return;

  const str = (key: string, max = 300) =>
    String(formData.get(key) ?? "").trim().slice(0, max);

  await db.blogSettings.upsert({
    where: { id: "default" },
    create: { id: "default" },
    update: {
      blogName: str("blogName", 80) || "FiveM Coach Blog",
      blogSubtitle: str("blogSubtitle", 160),
      defaultAuthor: str("defaultAuthor", 80),
      titleTemplate: str("titleTemplate", 120) || "%s | FiveM Coach",
      descriptionTemplate: str("descriptionTemplate", 300),
      defaultOgImage: str("defaultOgImage", 500),
      webhookUrl: str("webhookUrl", 500),
    },
  });
  revalidatePath("/admin/blog/settings");
}

interface FieldProps {
  name: string;
  label: string;
  hint: string;
  defaultValue: string;
  textarea?: boolean;
  placeholder?: string;
}

function Field({ name, label, hint, defaultValue, textarea, placeholder }: FieldProps) {
  return (
    <div className="bos-field">
      <label htmlFor={`set-${name}`}>{label}</label>
      {textarea ? (
        <textarea
          id={`set-${name}`}
          name={name}
          defaultValue={defaultValue}
          placeholder={placeholder}
          rows={3}
          className="bos-textarea"
        />
      ) : (
        <input
          id={`set-${name}`}
          name={name}
          defaultValue={defaultValue}
          placeholder={placeholder}
          className="bos-input"
        />
      )}
      <span className="bos-hint">{hint}</span>
    </div>
  );
}

export default async function BlogSettingsPage() {
  const s = await getSettings();

  return (
    <>
      <div className="bos-row bos-wrap" style={{ alignItems: "flex-start" }}>
        <div className="bos-grow">
          <h1 className="bos-page-title">Settings</h1>
          <p className="bos-page-sub">
            Blog identity and SEO defaults. The public blog and article metadata read these
            values; the crawl surface below is generated from real routes.
          </p>
        </div>
      </div>

      <div className="bos-grid g-main" style={{ marginTop: "var(--bos-pad)" }}>
        <form action={saveSettings} className="bos-card">
          <div className="bos-card-head">
            <div>
              <div className="bos-card-title">Identity & SEO defaults</div>
              <div className="bos-card-sub">Used wherever an article does not set its own value</div>
            </div>
          </div>
          <div className="bos-card-pad bos-col" style={{ gap: 16 }}>
            <Field
              name="blogName"
              label="Blog name"
              hint="Shown as the Blog OS workspace brand in the sidebar"
              defaultValue={s.blogName}
            />
            <Field
              name="blogSubtitle"
              label="Subtitle"
              hint="Reserved identity line (kept with the brand for future surfaces)"
              defaultValue={s.blogSubtitle}
            />
            <Field
              name="defaultAuthor"
              label="Default author"
              hint="Applied to new drafts created without a byline"
              defaultValue={s.defaultAuthor}
            />
            <Field
              name="titleTemplate"
              label="SEO title template"
              hint="Drives every article's <title>; %s is replaced with the article title"
              defaultValue={s.titleTemplate}
            />
            <Field
              name="descriptionTemplate"
              label="Default meta description"
              hint="Fallback when an article has no meta description (not recommended to rely on)"
              defaultValue={s.descriptionTemplate}
              textarea
            />
            <Field
              name="defaultOgImage"
              label="Default OG image URL"
              hint="Fallback social card before the generated /og image kicks in"
              defaultValue={s.defaultOgImage}
              placeholder="https://..."
            />
            <Field
              name="webhookUrl"
              label="Lead webhook URL"
              hint="Optional: every new lead is POSTed here as JSON (CRM, Zapier, Discord)"
              defaultValue={s.webhookUrl}
              placeholder="https://hooks..."
            />
            <div className="bos-row" style={{ justifyContent: "flex-end" }}>
              <button type="submit" className="bos-btn primary">Save settings</button>
            </div>
          </div>
        </form>

        <div className="bos-col" style={{ gap: "var(--bos-pad)" }}>
          <div className="bos-card">
            <div className="bos-card-head">
              <div className="bos-card-title">Crawl surface</div>
            </div>
            <div className="bos-card-pad bos-col" style={{ gap: 10, fontSize: 13 }}>
              <div className="bos-row" style={{ justifyContent: "space-between" }}>
                <span>Sitemap</span>
                <a className="bos-mono" style={{ fontSize: 11.5, color: "var(--bos-accent)" }} href="/sitemap.xml" target="_blank" rel="noreferrer">
                  /sitemap.xml
                </a>
              </div>
              <div className="bos-row" style={{ justifyContent: "space-between" }}>
                <span>Robots</span>
                <a className="bos-mono" style={{ fontSize: 11.5, color: "var(--bos-accent)" }} href="/robots.txt" target="_blank" rel="noreferrer">
                  /robots.txt
                </a>
              </div>
              <div className="bos-row" style={{ justifyContent: "space-between" }}>
                <span>Public blog</span>
                <a className="bos-mono" style={{ fontSize: 11.5, color: "var(--bos-accent)" }} href="/blog" target="_blank" rel="noreferrer">
                  /blog
                </a>
              </div>
              <p style={{ margin: 0, fontSize: 12, color: "var(--bos-muted)" }}>
                Both are generated routes; published articles join the sitemap automatically and
                noindex articles are excluded.
              </p>
            </div>
          </div>

          <div className="bos-card">
            <div className="bos-card-head">
              <div className="bos-card-title">Last saved</div>
            </div>
            <div className="bos-card-pad">
              <p className="bos-mono" style={{ margin: 0, fontSize: 12, color: "var(--bos-muted)" }}>
                {s.updatedAt.toLocaleString("en", { dateStyle: "medium", timeStyle: "short" })}
              </p>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}

