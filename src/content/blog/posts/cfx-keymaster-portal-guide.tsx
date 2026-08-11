import Link from "next/link";
import { KeyFact, PullQuote, KISHI_AUTHOR, type BlogPost } from "./_shared";

export const CFX_KEYMASTER_PORTAL_GUIDE_POST: BlogPost = {
  slug: "cfx-keymaster-portal-guide",
  title: "Cfx Keymaster Is Retired: How FiveM License Keys Work on the Cfx.re Portal",
  metaTitle: "Cfx Keymaster Is Retired: FiveM License Keys on the Cfx Portal",
  description:
    "Cfx.re retired Keymaster in favor of the Cfx.re Portal. Where FiveM license keys live now, how to generate one without a server IP, and how to migrate an existing server.",
  excerpt:
    "Every FiveM setup guide used to start at keymaster.fivem.net. That era is over: Cfx.re moved license keys, assets, and subscriptions to the Cfx.re Portal and shut down Keymaster's asset and grant pages in late 2025. Here is what changed, how key generation works now (no server IP required), and how to move an existing server without downtime.",
  publishedAt: "2026-07-23",
  updatedAt: "2026-07-23",
  author: KISHI_AUTHOR,
  reviewedBy: KISHI_AUTHOR,
  tags: ["cfx-keymaster", "cfx-portal", "fivem-license-key", "sv-licensekey", "server-setup"],
  category: "Guides",
  readingTime: 7,
  primaryQueryCluster: [
    "cfx keymaster",
    "keymaster fivem",
    "fivem license key",
    "cfx portal server key",
  ],
  aiAnswerTarget:
    "Cfx Keymaster is retired. FiveM server license keys are now created and managed on the Cfx.re Portal (portal.cfx.re), bound to your Cfx.re account. Generating a key takes one field, a display name, with no server IP required; the key then goes into server.cfg as sv_licenseKey. Existing Keymaster users sign in to the Portal with the same Cfx.re account to manage or regenerate their keys.",
  ctaType: "membership",
  relatedLinks: [
    { label: "How to start a FiveM server: the full guide", href: "/learn/how-to-start-a-fivem-server" },
    { label: "How to make a FiveM server in 2026, step by step", href: "/blog/how-to-make-a-fivem-server-2026" },
    { label: "FiveM server not showing in the server list", href: "/blog/fivem-server-not-showing-in-server-list" },
    { label: "How to update FiveM server artifacts", href: "/blog/how-to-update-fivem-server-artifacts" },
  ],
  evidenceNotes: [
    "Portal launch date and the gradual deprecation of Keymaster come from the official Cfx.re announcement 'Introducing the Cfx.re Portal' (forum.cfx.re, December 2, 2024).",
    "The October 15, 2025 shutdown of Keymaster's Assets and Grants pages and the December 1, 2025 end of Patreon-based subscriptions come from the Cfx.re announcement 'Deprecating Assets and Grants Within Keymaster' (forum.cfx.re).",
    "Key generation steps (display name only, no IP field) come from the official Cfx support article 'How to create a server registration key for your FiveM/RedM server' (support.cfx.re); the regeneration steps and config warning come from 'How to regenerate a server registration key on Portal'.",
    "The 'register a free license key on the Cfx Portal' instruction and the sv_licenseKey server.cfg usage come from the FiveM server manual at docs.fivem.net (Setting up a server).",
    "As of this article's publish date, keymaster.fivem.net still serves a sign-in page, so we describe Keymaster as retired from active use rather than deleted.",
  ],
  faq: [
    {
      q: "Is Cfx Keymaster still a thing?",
      a: "No, not for day-to-day use. Cfx.re announced Keymaster's gradual deprecation when the Cfx.re Portal launched on December 2, 2024, and shut down Keymaster's Assets and Grants pages on October 15, 2025. The official FiveM docs now direct all license key registration to portal.cfx.re. The old keymaster.fivem.net address still shows a sign-in page, but key, asset, and subscription management happens on the Portal.",
    },
    {
      q: "Where do I get a FiveM license key now?",
      a: "On the Cfx.re Portal. Sign in at portal.cfx.re with your Cfx.re account, open the Servers section (Registration Keys), select Generate Key, enter a display name for your server, and generate. The key appears in your list of server registration keys, and the FiveM docs describe registering it as free.",
    },
    {
      q: "Do I need my server IP to register a FiveM license key?",
      a: "No. The old Keymaster form asked for your server's public IP when generating a key. The Portal's key creation dialog asks only for a display name, so you can generate a key before you have picked a host, and moving your server to a new IP does not involve the key form at all.",
    },
    {
      q: "Will my old Keymaster key still work on my server?",
      a: "Your server registration keys are tied to your Cfx.re account, and the Portal is now the place to manage them. Sign in to portal.cfx.re with the same Cfx.re account you used for Keymaster and check the Registration Keys list. If a key misbehaves, regenerate it there and update sv_licenseKey in server.cfg with the new value, as Cfx.re's own support article instructs.",
    },
    {
      q: "Where does the license key go in my server files?",
      a: "In server.cfg, on the sv_licenseKey line: sv_licenseKey \"yourKeyHere\". This is unchanged from the Keymaster era. FXServer reads it at startup, so restart the server after editing the line.",
    },
  ],
  body: () => (
    <>
      <p>
        For years, every FiveM setup guide had the same second step: go to
        keymaster.fivem.net, enter your server&apos;s IP, and generate a license
        key. If you are following one of those guides today, you are following an
        outdated map. Cfx.re moved license keys, purchased assets, and
        subscriptions to the{" "}
        <a href="https://portal.cfx.re" target="_blank" rel="noopener noreferrer">Cfx.re Portal</a>,
        and the official FiveM documentation now points there and only there.
      </p>
      <p>
        <strong>Short answer:</strong> Cfx Keymaster is retired. FiveM server
        license keys are created and managed on the Cfx.re Portal, bound to your
        Cfx.re account. Generating a key takes one field, a display name, with no
        server IP required. The key still goes into server.cfg as sv_licenseKey,
        exactly where it always did. If you ran a server in the Keymaster era,
        sign in to the Portal with the same Cfx.re account and your keys are
        managed from there.
      </p>

      <h2>What Cfx Keymaster was</h2>
      <p>
        Keymaster was Cfx.re&apos;s server key management site; its sign-in page
        described it as the place to &quot;manage your server
        registrations.&quot; It was where you generated the license key that
        FXServer requires to start, where paid assets from the Cfx.re ecosystem
        were granted to your account, and where Element Club perks connected via
        Patreon. Its defining quirk was the registration form: generating a key
        meant entering your server&apos;s public IP address up front, which
        confused first-time owners who had not rented a host yet and annoyed
        anyone whose IP changed.
      </p>

      <h2>What changed, and when</h2>
      <p>
        The transition happened in stages, all announced on the official Cfx.re
        forum:
      </p>
      <ul>
        <li>
          <strong>December 2, 2024:</strong> Cfx.re launched the Portal, described
          as a web experience to &quot;better manage your FiveM/RedM servers,
          creations, and subscriptions,&quot; and announced that Keymaster
          &quot;will be gradually deprecated as part of this rollout.&quot; New
          Patreon memberships stopped being accepted the same day.
        </li>
        <li>
          <strong>October 15, 2025:</strong> the Assets and Grants pages inside
          Keymaster were deprecated; Cfx.re stated that all future FiveM/RedM
          asset management should take place on the Portal.
        </li>
        <li>
          <strong>December 1, 2025:</strong> support for existing Patreon-based
          Element Club subscriptions ended; subscriptions now run through the
          Portal directly.
        </li>
      </ul>
      <p>
        Today the server manual at{" "}
        <a href="https://docs.fivem.net/docs/server-manual/setting-up-a-server/" target="_blank" rel="noopener noreferrer">docs.fivem.net</a>{" "}
        has one instruction on the subject: &quot;register a free license key on
        the Cfx Portal.&quot; Keymaster is not mentioned in the setup flow at
        all. The old keymaster.fivem.net address still serves a sign-in page as
        of this writing, but it is a leftover, not a workflow: keys, assets, and
        subscriptions are managed on the Portal.
      </p>

      <h2>How FiveM license keys work on the Portal</h2>
      <p>
        The model is account-bound. Your server registration keys live under
        your Cfx.re account on the Portal, alongside any purchased assets and
        your subscription, instead of being spread across separate tools.
        Creating a key follows the steps from Cfx.re&apos;s own support article:
      </p>
      <ul>
        <li>Sign in at portal.cfx.re with your Cfx.re account.</li>
        <li>Open the Servers section and go to Registration Keys.</li>
        <li>Select Generate Key.</li>
        <li>Enter a display name for your server and confirm.</li>
        <li>The new key appears in your list of server registration keys.</li>
      </ul>
      <KeyFact label="The biggest practical change">
        The Portal&apos;s key dialog asks for a display name and nothing else.
        The old Keymaster form required your server&apos;s public IPv4 address at
        generation time. That requirement is gone, which means you can generate a
        key before you have chosen a host, and a hosting move no longer sends you
        back to a key registration form.
      </KeyFact>
      <p>
        Using the key is unchanged. It goes into server.cfg on the sv_licenseKey
        line, as the FiveM server manual shows: sv_licenseKey
        &quot;licenseKeyGoesHere&quot;. FXServer reads the value at startup, so
        restart the server after you paste it in. If you are building your first
        server and want the full sequence around this step, our{" "}
        <Link href="/blog/how-to-make-a-fivem-server-2026">step-by-step server guide</Link>{" "}
        covers hardware, FXServer, txAdmin, and frameworks in order.
      </p>

      <h2>Migrating an existing key or server</h2>
      <p>
        If your server predates the Portal, the migration is mostly an account
        sign-in, not a rebuild. The Portal and Keymaster hang off the same
        Cfx.re account, and Cfx.re published support articles to guide the
        transition when the Portal launched. The practical checklist:
      </p>
      <ul>
        <li>
          Sign in to portal.cfx.re with the same Cfx.re account you used for
          Keymaster.
        </li>
        <li>
          Open Servers, then Registration Keys, and confirm your server&apos;s
          key is listed there.
        </li>
        <li>
          Leave server.cfg alone if the key is present and the server starts:
          a working sv_licenseKey line does not need to be touched just because
          the management site changed.
        </li>
        <li>
          If a key is missing or behaving oddly, generate a fresh one on the
          Portal (it takes one field) and swap the value in server.cfg.
        </li>
      </ul>
      <p>
        While you are in migration mode, check the rest of your update hygiene
        too: an old server that predates the Portal usually also runs old server
        artifacts, and{" "}
        <Link href="/blog/how-to-update-fivem-server-artifacts">updating FiveM server artifacts</Link>{" "}
        is the companion chore. Our lesson on{" "}
        <Link href="/school/lessons/artifacts-txadmin">artifacts and txAdmin</Link>{" "}
        walks through that side in the FiveM Coach school.
      </p>

      <h2>IP changes and dynamic IPs: what actually breaks now</h2>
      <p>
        Under Keymaster, the IP field in the registration form made owners
        assume their license was tied to their address, and IP changes triggered
        key panic. On the Portal there is no IP field to keep in sync, so a new
        VPS, a host migration, or a home connection with a dynamic IP is not a
        licensing event.
      </p>
      <p>
        What an IP change still affects is reachability. Your endpoints in
        server.cfg bind to a port (30120 on TCP and UDP by default, per the
        FiveM server manual), your router forwards that port to a specific local
        machine, and your players connect to whatever address the server list
        last saw. Move addresses and it is those layers, port forwarding, DNS,
        firewall rules, that need attention, not the license key. If players
        cannot find you after a move, work through our{" "}
        <Link href="/blog/fivem-server-not-showing-in-server-list">server list troubleshooting guide</Link>{" "}
        before you touch the key.
      </p>
      <PullQuote>
        The license key model moved from address-bound paperwork to
        account-bound access. If your server disappears after an IP change, the
        problem is reachability, not licensing.
      </PullQuote>

      <h2>Troubleshooting</h2>
      <h3>The server rejects the key</h3>
      <p>
        Check the sv_licenseKey line first: the full key inside quotes, no
        leading or trailing spaces, no line breaks from a bad paste, and only one
        sv_licenseKey line in the file. If the line is clean and the key still
        fails, regenerate it on the Portal: open Registration Keys, pick the
        server entry, select Regenerate, and confirm. Cfx.re&apos;s support
        article adds the step people forget: &quot;Do not forget to update your
        server configuration with your regenerated server registration
        key.&quot; Paste the new value into server.cfg and restart.
      </p>
      <h3>The server starts but never appears in the list</h3>
      <p>
        A valid key gets you a running server, not a visible one. Visibility
        depends on your endpoints and firewall: FiveM uses port 30120 on both
        TCP and UDP by default, and both must be open and forwarded for the
        server to be reachable from outside. The full checklist, including the
        settings that intentionally hide servers, is in the{" "}
        <Link href="/blog/fivem-server-not-showing-in-server-list">server list guide</Link>.
      </p>

      <h2>The map changed, the route is shorter</h2>
      <p>
        The Keymaster era added a step that tripped up first-time owners at the
        exact moment they had the least context. The Portal removes it: one
        account, one dashboard, a key in one field, and no IP paperwork. If you
        are setting up your first server around that key, the{" "}
        <Link href="/learn/how-to-start-a-fivem-server">full launch guide</Link>{" "}
        takes you from empty VPS to first player in the right order, and the
        FiveM Coach membership exists for everything the guides cannot untangle
        alone.
      </p>
    </>
  ),
};

