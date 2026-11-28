import Image from "next/image";
import {
  BookOpen,
  Clock,
  HeartHandshake,
  MapPin,
  MessageCircle,
  QrCode,
  ScrollText,
  Users
} from "lucide-react";
import { FloatingChat } from "@/components/FloatingChat";
import { ChurchSocials } from "@/components/ChurchSocials";
import { MapLink } from "@/components/MapLink";
import { CHURCH_FULL_NAME, CHURCH_NAME, CHURCH_SHORT_NAME } from "@/lib/churchLinks";
import { CopyField } from "@/components/CopyField";
import { paymentAction, paymentMethodLabel } from "@/lib/paymentLinks";
import { HeroBackdrop, HeroMenu, HeroQuickActions } from "@/components/HeroExperience";
import { GeneratedQrCode } from "@/components/GeneratedQrCode";
import { StatusBadge } from "@/components/StatusBadge";
import { LiftCard, Reveal } from "@/components/MotionPrimitives";
import { ScrollHeader } from "@/components/ScrollHeader";
import { publicSnapshot, readPublicDb } from "@/lib/store";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const db = await readPublicDb();
  const data = publicSnapshot(db);
  // The old `affirmations` collection is hardcoded [] everywhere in the store,
  // so this tile could only ever render "pending approval". The Bible plan's
  // weeklyAffirmation is the field the church actually edits.
  const affirmation = data.bibleReadings.find((reading) => reading.weeklyAffirmation?.trim());
  const approvedResources = data.resources.filter((resource) => resource.status === "published");
  const givingCards = [...data.paymentQrSettings.map((item) => ({
    id: item.id,
    label: item.label,
    purpose: paymentMethodLabel(item.paymentMethod),
    instructions: item.instructions,
    qrUrl: item.qrImageUrl,
    // A way into the app -- nobody can scan the screen they are holding.
    // data.settings, not the `settings` alias below: that const is declared
    // after this block, so referencing it here is a temporal dead zone and the
    // whole page 500s.
    pay: paymentAction(item.paymentMethod, data.settings)
  })), ...data.givingItems.map((item) => ({
    id: item.id,
    label: item.label,
    purpose: item.purpose,
    instructions: item.instructions,
    qrUrl: item.qrUrl,
    pay: { href: "", cta: "", note: "" }
  }))].slice(0, 2);
  const section = (key: string) => data.siteSections.find((item) => item.key === key);
  const heroSection = section("home_hero");
  const aiSection = section("ai_chat_intro");
  const servicesSection = section("services");
  const churchRhythmSection = section("church_rhythm") || section("events_intro");
  const departmentsSection = section("departments_intro");
  const bibleSection = section("bible_plan");
  const givingSection = section("giving");
  const resourcesSection = section("resources");
  const footerSection = section("footer_platform");
  const settings = data.settings;
  const activeFirstTimerForm = data.customForms.find((form) =>
    form.formType === "first_timer" &&
    (!settings.homepageFirstTimerFormId || form.id === settings.homepageFirstTimerFormId)
  ) || data.customForms.find((form) => form.formType === "first_timer");
  const showFirstTimerForm = settings.showFirstTimerOnHomepage !== false && String(settings.showFirstTimerOnHomepage) !== "false" && Boolean(activeFirstTimerForm);
  // The check-in code is permanent, so this no longer waits for a gathering to
  // be published. It used to: the QR vanished from the homepage unless an admin
  // had remembered to open a session that morning, which is exactly the step
  // the church asked to stop having to remember.
  const showAttendance = settings.showAttendanceOnHomepage !== false && String(settings.showAttendanceOnHomepage) !== "false";

  return (
    <main id="home" className="bg-ivory text-ink">
      <FloatingChat prompt={typeof aiSection?.metadata?.aiPrompt === "string" ? aiSection.metadata.aiPrompt : typeof heroSection?.metadata?.aiPrompt === "string" ? heroSection.metadata.aiPrompt : aiSection?.body} />
      <ScrollHeader>
        <a href="#home" className="focus-ring flex min-h-12 items-center gap-3">
          <LogoPlate small />
          {/* Was `hidden … sm:inline` and read "MOSAIC LIVE" -- so on a phone the
              header carried no words at all, and on desktop it named the
              software rather than the church. Matches PublicLayout now. */}
          <span className="border-l border-white/20 pl-3 text-[0.8rem] font-semibold leading-tight tracking-[0.1em] text-white/85 sm:text-sm sm:tracking-[0.14em]">
            {CHURCH_NAME}
          </span>
        </a>
      </ScrollHeader>

      <section className="hero-pinned cinematic-grain relative min-h-[30rem] overflow-hidden bg-black px-4 pb-8 pt-20 text-white md:min-h-screen md:px-6 md:pb-9 md:pt-24">
        <HeroBackdrop />

        <div className="relative z-10 mx-auto flex min-h-[22rem] max-w-7xl flex-col items-center justify-between text-center md:min-h-[calc(100dvh-6.75rem)]">
          <Reveal className="flex w-full flex-col items-center">
            <HeroMenu />
          </Reveal>

          <Reveal delay={0.18} className="flex w-full flex-col items-center">
            <h1 className="hero-title mt-5 text-center text-[clamp(2.75rem,12vw,10.3rem)] font-black uppercase leading-[0.84] tracking-[-0.04em] text-white md:mt-6">
              <span className="block text-[0.55em] tracking-[-0.02em]">Welcome To</span>
              <span className="block">MOSAIC</span>
              <span className="block text-[0.34em] font-bold tracking-[0.04em]">Christian Community</span>
            </h1>
            <span className="mt-5 h-1 w-20 rounded-full bg-brass shadow-[0_0_24px_rgba(198,161,91,0.76)] md:w-24" />
            <p className="font-sans-ui text-legible mt-4 max-w-xl text-lg leading-7 text-white md:mt-6 md:text-2xl md:leading-[1.35]">
              {heroSection?.body || "A TRAINING GROUND FOR CHRISTIAN LEADERS"}
            </p>
            {/* The church asked for the two visitor routes to be reachable
                from the opening screen, not only from the menu. */}
            <HeroQuickActions
              actions={[
                { label: "Plan Your Visit", href: "/visit", icon: "visit" },
                { label: "I'm New Here", href: "/first-timer", icon: "ministry" },
                { label: "Ask for prayer", href: "/visit", icon: "prayer" }
              ]}
            />
          </Reveal>

          <div className="h-2 w-full md:h-10" aria-hidden="true" />
        </div>
      </section>

      <div className="scrolls-over-hero bg-ivory">
      <section className="border-y border-black/8 bg-smoke px-4 py-8 md:px-6">
        {/* Two cards, not three. The third was a "Privacy boundary" notice about
            our own data policy -- written for us, not for someone looking up
            what time service starts, and it took a third of the most valuable
            strip on the page. */}
        {/* Full width and stacked on a phone, not two-up. These two carry the
            longest copy on the page -- the service times and a bilingual street
            address -- and in a 166px column every line broke after two or three
            words, leaving a tall column of empty space beside the short one. */}
        <div className="font-sans-ui mx-auto grid max-w-7xl gap-3 md:grid-cols-2 md:gap-4">
          {/* Fixed label rather than servicesSection.title, which reads "Service
              rhythm" in the database. Editable copy returns the moment that row
              says something a visitor would recognise. */}
          <Rhythm icon={<Clock />} label="Weekly Gatherings" value={servicesSection?.body || data.settings.serviceTimes} />
          <Rhythm icon={<MapPin />} label="Location" value={data.settings.locationAddress || data.settings.location}>
            {(data.settings.locationAddress || data.settings.locationAddressZh) && (
              <>
                <CopyField
                  className="mt-3"
                  value={data.settings.locationAddressZh || ""}
                  copyValue={[data.settings.locationAddress, data.settings.locationAddressZh].filter(Boolean).join("\n")}
                  copyLabel="Copy the church address in English and Chinese"
                />
                {/* Copy stays alongside it: inside WeChat's webview a map handoff
                    may not fire, and pasting is the reliable path there. */}
                <MapLink
                  className="mt-3"
                  address={data.settings.locationAddress}
                  addressZh={data.settings.locationAddressZh}
                />
              </>
            )}
          </Rhythm>
        </div>
      </section>

      <section id="connect" className="bg-ivory px-4 py-12 md:py-20 md:px-6">
        <div className="mx-auto max-w-7xl">
          <Reveal>
            <SectionIntro
              center
              eyebrow="Connect"
              title="Connect With MCC"
              text="Whether you&rsquo;re new, ready to join the family, seeking prayer, or hoping to speak with someone, we&rsquo;re here for you."
            />
          </Reveal>
          <div className="grid-center-orphan mt-8 grid grid-cols-2 gap-3 md:mt-10 md:grid-cols-3 md:gap-4">
            <ConnectAction
              icon={<QrCode />}
              label="I&rsquo;m New Here"
              text="Tell us a little about yourself&mdash;we&rsquo;d love to welcome you and help you get connected."
              cta="Get Connected"
              href={showFirstTimerForm && activeFirstTimerForm ? `/first-timer/${activeFirstTimerForm.qrToken}` : "/first-timer"}
            />
            <ConnectAction
              icon={<Users />}
              label="Join the Mosaic Family"
              text="Complete a membership form so our church team can welcome you, stay connected, and support your growth."
              cta="Become a Member"
              href="/membership/create"
            />
            {/* "Mark Attendance" used to sit here, pointing at the same link as
                the QR section two screens above. The visit/prayer route had a
                whole section of its own whose only payload was this link. */}
            <ConnectAction
              icon={<MessageCircle />}
              label="Speak With a Church Leader"
              text="Book a private conversation for prayer, spiritual guidance, or personal support."
              cta="Book a Conversation"
              href="/visit"
            />
          </div>
        </div>
      </section>

      {data.events.length > 0 && (
      <section id="events" className="px-4 py-12 md:py-20 md:px-6">
        <div className="mx-auto grid max-w-7xl gap-10 lg:grid-cols-[0.82fr_1.18fr]">
          <Reveal>
            <SectionIntro eyebrow={churchRhythmSection?.subtitle || "Church rhythm"} title={churchRhythmSection?.title || "One public place for services, prayer, and announcements."} text={churchRhythmSection?.body || "Approved church activity moves out of scattered chats and into a calm, reliable public calendar."} />
          </Reveal>
          <div className="grid gap-4">
            {data.events.slice(0, 3).map((event, index) => (
              <Reveal key={event.id} delay={index * 0.04}>
                <LiftCard className="surface-panel p-5">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                      <p className="font-sans-ui text-sm font-bold uppercase tracking-[0.16em] text-stone">{event.category}</p>
                      <h3 className="mt-2 text-2xl font-black">{event.title}</h3>
                      <p className="font-sans-ui mt-2 leading-7 text-stone">{event.description}</p>
                    </div>
                    <StatusBadge status={event.status} />
                  </div>
                  <p className="font-sans-ui mt-5 text-sm font-bold text-cedar">{event.date} at {event.time} | {event.location}</p>
                </LiftCard>
              </Reveal>
            ))}
          </div>
        </div>
      </section>
      )}

      {data.departments.length > 0 && (
      <section id="departments" className="bg-charcoal px-4 py-12 md:py-20 text-white md:px-6">
        <div className="mx-auto max-w-7xl">
          <Reveal>
            <div className="mb-10">
              <SectionIntro center inverse eyebrow={departmentsSection?.subtitle || "Departments"} title={departmentsSection?.title || "Find your place to serve"} text="Every team here is a way to use what God has given you, alongside people who will know you." />
            </div>
          </Reveal>
          <div className="grid-center-orphan grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-4">
            {data.departments.slice(0, 3).map((department, index) => (
              <Reveal key={department.id} delay={index * 0.05}>
                <LiftCard className="card-fixed h-full bg-white/[0.055] p-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.09),0_22px_70px_rgba(0,0,0,0.24)] backdrop-blur md:p-6">
                  <h3 className="text-lg font-black leading-tight md:text-2xl md:leading-tight">{department.name}</h3>
                  <p className="font-sans-ui mt-3 text-sm leading-6 text-white/70 md:mt-4 md:text-base md:leading-7">{department.purpose}</p>
                  <p className="font-sans-ui mt-4 text-sm font-bold text-brass md:mt-5">{department.meetingSchedule}</p>
                </LiftCard>
              </Reveal>
            ))}
          </div>
        </div>
      </section>
      )}

      <section id="bible" className="px-4 py-12 md:py-20 md:px-6">
        <div className="mx-auto grid max-w-7xl gap-6">
          {/* The scripture card runs full width, with Faithfulness and Giving in
              an equal three-across row beneath it -- the same arrangement as the
              Connect cards. They used to be stacked in a narrow right-hand
              column, which left the giving QR too small to scan comfortably. */}
          <Reveal>
            <div className="relative min-h-[19rem] overflow-hidden bg-charcoal p-6 text-white shadow-glass md:min-h-[420px] md:p-8">
              <Image src="/website-bg4.png" alt="MCC church building" fill sizes="100vw" className="-z-10 object-cover opacity-46" />
              <div className="absolute inset-0 -z-10 bg-[linear-gradient(90deg,rgba(34,34,32,0.82),rgba(34,34,32,0.48))]" />
              <BookOpen className="mb-8 text-brass" size={34} aria-hidden="true" />
              <p className="font-sans-ui text-sm font-bold uppercase tracking-[0.22em] text-brass">{bibleSection?.subtitle || "Bible Plan"}</p>
              <h2 className="mt-4 max-w-xl text-3xl font-black leading-tight md:text-5xl md:leading-tight">{bibleSection?.title || "Daily scripture rhythm for the whole church."}</h2>
              <p className="font-sans-ui mt-4 max-w-xl leading-7 text-white/76 md:mt-5 md:text-lg md:leading-8">
                {bibleSection?.body || `${data.bibleReadings[0]?.readings || "Reading plan pending"} begins the visible reading plan, supported by weekly reflection and action.`}
              </p>
            </div>
          </Reveal>

          {(affirmation || showAttendance || givingCards.length > 0) && (
            <div
              id="giving"
              className={`grid-center-orphan grid grid-cols-2 gap-3 md:gap-4 ${
                (affirmation || showAttendance ? 1 : 0) + givingCards.length >= 3 ? "md:grid-cols-3" : "md:grid-cols-2"
              }`}
            >
              {givingCards.map((qr, index) => (
                <Reveal key={qr.id} delay={0.08 + index * 0.05}>
                  <LiftCard className="surface-panel card-fixed h-full p-5 md:p-6">
                    <div className="mb-3 grid h-10 w-10 place-items-center rounded-2xl bg-charcoal text-brass md:mb-4 md:h-12 md:w-12">
                      <QrCode size={20} aria-hidden="true" />
                    </div>
                    <p className="font-sans-ui text-xs font-bold uppercase tracking-[0.16em] text-cedar">
                      {givingSection?.subtitle || "Giving"}
                    </p>
                    <h3 className="mt-1 text-base font-black leading-tight md:text-2xl md:leading-tight">{qr.label}</h3>
                    <p className="font-sans-ui mt-1 text-sm font-bold text-stone">{qr.purpose}</p>
                    {/* A plain image on purpose: a long press has to keep
                        offering "Save" / "Extract QR code", which on WeChat is
                        the only route that actually completes a payment. */}
                    {qr.qrUrl && (
                      <img
                        src={qr.qrUrl}
                        alt={`${qr.purpose} offering code`}
                        className="mt-4 w-full max-w-[13rem] rounded-2xl bg-white object-contain p-2"
                      />
                    )}
                    {qr.pay.note && (
                      <p className="font-sans-ui mt-3 text-xs font-semibold text-stone/80">{qr.pay.note}</p>
                    )}
                    {qr.pay.href && (
                      <a
                        href={qr.pay.href}
                        rel="noreferrer"
                        className="focus-ring mt-3 inline-flex min-h-11 items-center justify-center rounded-full bg-ink px-4 font-sans-ui text-sm font-black text-white transition-[background-color,transform] duration-200 hover:bg-moss active:scale-[0.97]"
                      >
                        {qr.pay.cta}
                      </a>
                    )}
                    {/* Shown again now the field carries an instruction for the
                        giver ("Scan with Alipay to give."). It was hidden while
                        it held the platform's own disclaimer instead. */}
                    {qr.instructions && (
                      <p className="font-sans-ui mt-3 text-sm leading-6 text-stone">{qr.instructions}</p>
                    )}
                  </LiftCard>
                </Reveal>
              ))}

              {/* Last in the DOM so that on a phone the two offering codes pair
                  off in the first row and this drops beneath them, full width --
                  .grid-center-orphan keys off :last-child:nth-child(odd), which
                  is DOM order, not visual order.

                  md:order-first puts it back at the head of the desktop row, so
                  the three-across arrangement above the breakpoint is exactly
                  what it was. */}
              {(affirmation || showAttendance) && (
                <Reveal delay={0.18} className="md:order-first">
                  <FeatureBlock
                    icon={<HeartHandshake size={20} />}
                    title={affirmation?.monthlyTheme?.trim() || "This week"}
                    text={affirmation?.weeklyAffirmation || ""}
                  >
                    {/* The check-in code lives here rather than in a band of its
                        own, which the church could not find. Laid out like the
                        offering cards: words first, code underneath.

                        Wrapped in a link because roughly nine in ten visitors
                        are reading this ON a phone and cannot scan their own
                        screen -- a code with no tappable path would be useless
                        to almost everyone who sees it. */}
                    {showAttendance && (
                      <a
                        href="/checkin"
                        className="focus-ring mt-4 block w-full max-w-[13rem] transition-transform duration-200 hover:-translate-y-0.5 active:scale-[0.98]"
                      >
                        <GeneratedQrCode
                          value="/checkin"
                          label={`${CHURCH_SHORT_NAME} attendance check-in QR`}
                          size={208}
                          className="w-full rounded-2xl bg-white object-contain p-2"
                        />
                        <span className="font-sans-ui mt-3 block text-sm font-bold text-cedar">
                          Scan or tap to check in
                        </span>
                      </a>
                    )}
                  </FeatureBlock>
                </Reveal>
              )}
            </div>
          )}
        </div>
      </section>

      {/* Giving moved up beside the scripture card. The platform disclaimer that
          closed this section ("Mosaic Live displays approved giving instructions
          only…") is gone with it -- it explained the software's role to someone
          who only wanted to know how to give. */}

      {/* The Visit section was a full screen whose entire payload was one link
          to /visit, alongside two cards restating the Events and Departments
          sections directly above it. It is now a card in the Connect row. */}

      <footer className="bg-charcoal px-4 py-12 text-white md:px-6">
        <div className="mx-auto grid max-w-7xl gap-8 md:grid-cols-[1.1fr_0.9fr_0.8fr]">
          <div>
            {/* The logo is the admin entry point. The labelled Admin Portal
                link that used to sit in the Platform column advertised the
                dashboard to every visitor; the mark keeps the route without
                putting it in the public copy. The aria-label still names the
                destination for screen-reader users. */}
            <a
              href="/admin"
              aria-label="Mosaic Christian Community admin portal"
              className="focus-ring inline-flex rounded-[1.4rem]"
            >
              <LogoPlate footer />
            </a>
            <p className="font-sans-ui mt-5 max-w-md leading-7 text-white/66">
              A church family in Changchun. Come as you are &mdash; there is a place for you here.
            </p>
            <ChurchSocials className="mt-5" />
          </div>
          <div className="font-sans-ui">
            <h3 className="text-xs font-black uppercase tracking-[0.18em] text-white/55">Church links</h3>
            {/* min-h-11: these were 24px tall, under the 44px a thumb needs. */}
            <div className="mt-3 grid grid-cols-2 text-white/70 md:grid-cols-1">
              <a href="/about" className="focus-ring flex min-h-11 items-center transition-colors duration-200 hover:text-white">About</a>
              <a href="/events" className="focus-ring flex min-h-11 items-center transition-colors duration-200 hover:text-white">Events</a>
              <a href="/departments" className="focus-ring flex min-h-11 items-center transition-colors duration-200 hover:text-white">Departments</a>
              <a href="/bible-plan" className="focus-ring flex min-h-11 items-center transition-colors duration-200 hover:text-white">Bible Plan</a>
              <a href="/resources" className="focus-ring flex min-h-11 items-center transition-colors duration-200 hover:text-white">Resources</a>
              <a href="/giving" className="focus-ring flex min-h-11 items-center transition-colors duration-200 hover:text-white">Giving</a>
              <a href="/visit" className="focus-ring flex min-h-11 items-center transition-colors duration-200 hover:text-white">Visit</a>
            </div>
          </div>
          <div className="font-sans-ui">
            <h3 className="text-xs font-black uppercase tracking-[0.18em] text-white/55">Platform</h3>
            <p className="mt-4 leading-7 text-white/68">{footerSection?.body || "Built and supported by CreaQ Technologies."}</p>
          </div>
        </div>
      </footer>
      </div>
    </main>
  );
}

function LogoPlate({ hero = false, small = false, footer = false }: { hero?: boolean; small?: boolean; footer?: boolean }) {
  const sizeClass = hero
    ? "h-[78px] w-[214px] md:h-[98px] md:w-[270px]"
    : footer
      ? "h-[58px] w-[156px]"
      : small
        ? "h-11 w-[118px]"
        : "h-[70px] w-[190px]";

  return (
    <span
      className={`relative isolate flex shrink-0 items-center justify-center overflow-hidden rounded-[1.4rem] bg-[linear-gradient(135deg,rgba(255,255,255,0.96),rgba(247,238,214,0.92),rgba(255,255,255,0.86))] p-2 shadow-[inset_0_1px_0_rgba(255,255,255,0.78),0_22px_58px_rgba(0,0,0,0.22)] backdrop-blur-xl transform-gpu transition-[transform,box-shadow] duration-300 hover:[transform:perspective(900px)_rotateX(4deg)_rotateY(-5deg)_translateY(-4px)_scale(1.02)] hover:shadow-[inset_0_1px_0_rgba(255,255,255,0.82),0_28px_76px_rgba(0,0,0,0.28),0_0_42px_rgba(198,161,91,0.24)] active:scale-[0.96] ${sizeClass}`}
    >
      <span className="absolute inset-0 -z-10 rounded-[inherit] bg-white/42" />
      <img
        src="/mcc-logo.png"
        alt="Mosaic Christian Community logo"
        className="relative z-10 h-full w-full object-contain p-1"
        loading={hero || small ? "eager" : "lazy"}
      />
    </span>
  );
}

function SectionIntro({
  eyebrow,
  title,
  text,
  inverse = false,
  center = false
}: {
  eyebrow: string;
  title: string;
  text: string;
  inverse?: boolean;
  center?: boolean;
}) {
  return (
    <div className={`max-w-2xl${center ? " mx-auto text-center" : ""}`}>
      <p className={`font-sans-ui text-sm font-bold uppercase tracking-[0.22em] ${inverse ? "text-brass" : "text-cedar"}`}>{eyebrow}</p>
      <h2 className={`mt-3 text-3xl font-black leading-tight md:text-5xl ${inverse ? "text-white" : "text-ink"}`}>{title}</h2>
      <p className={`font-sans-ui mt-4 text-lg leading-8 ${inverse ? "text-white/68" : "text-stone"}`}>{text}</p>
    </div>
  );
}

function Rhythm({ icon, label, value, children }: { icon: React.ReactNode; label: string; value: string; children?: React.ReactNode }) {
  return (
    <div className="surface-panel card-fixed gap-0 p-5">
      <div className="mb-3 grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-charcoal text-brass">{icon}</div>
      <div className="min-w-0 w-full">
        <p className="text-xs font-black uppercase tracking-[0.18em] text-cedar">{label}</p>
        <p className="mt-2 leading-7 text-stone">{value}</p>
        {children}
      </div>
    </div>
  );
}

/** Matches the Giving card beside it: boxed icon, then title and body. */
/**
 * `children` render below the text, the way the offering cards put their QR
 * under their instructions. Omit them and the card is exactly what it was.
 */
function FeatureBlock({ icon, title, text, children }: { icon: React.ReactNode; title: string; text: string; children?: React.ReactNode }) {
  return (
    <LiftCard className="surface-panel card-fixed h-full p-5 md:p-6">
      <div className="mb-3 grid h-10 w-10 place-items-center rounded-2xl bg-charcoal text-brass md:mb-4 md:h-12 md:w-12">
        {icon}
      </div>
      <p className="font-sans-ui text-xs font-bold uppercase tracking-[0.16em] text-cedar">This week</p>
      <h3 className="mt-1 text-base font-black leading-tight md:text-2xl md:leading-tight">{title}</h3>
      {text && <p className="font-sans-ui mt-2 text-sm leading-6 text-stone md:mt-3 md:text-base md:leading-7">{text}</p>}
      {children}
    </LiftCard>
  );
}

/**
 * A Connect card.
 *
 * On a phone these are a horizontal row -- icon, then text, then the action
 * pill -- because stacked vertically the three of them ran to about 250px each
 * and pushed the section past 1100px, three quarters of which was padding and
 * whitespace.
 *
 * `md:contents` dissolves both wrapper divs above the breakpoint, so the icon,
 * heading, text and pill become direct children of the anchor again -- the same
 * markup this card had before the row layout existed. Without it the extra
 * boxes shifted the desktop Connect section by 3px.
 */
function ConnectAction({ icon, label, text, href, cta, disabled = false }: { icon: React.ReactNode; label: string; text: string; href: string; cta: string; disabled?: boolean }) {
  const content = (
    <div className="card-fixed">
      <div className="mb-3 grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-charcoal text-brass md:mb-4 md:h-12 md:w-12">{icon}</div>
      <div className="min-w-0">
        {/* md:leading-tight is not redundant: md:text-xl lives in a media query
            that resolves after the base leading-tight, so without it the
            heading's line-height reverts to text-xl's default and the desktop
            card grows 3px. */}
        <h3 className="text-base font-black leading-tight md:text-xl md:leading-tight">{label}</h3>
        <p className="font-sans-ui mt-1.5 text-sm leading-6 text-stone md:mt-3">{text}</p>
      </div>
      <span className={`font-sans-ui mt-4 inline-flex min-h-10 w-full max-w-[12rem] items-center justify-center rounded-full px-4 text-sm font-bold ${disabled ? "bg-smoke text-stone" : "bg-moss text-white"}`}>
        {disabled ? "Not available yet" : cta}
      </span>
    </div>
  );

  if (disabled) {
    return (
      <div className="surface-panel h-full p-5 opacity-80">
        {content}
      </div>
    );
  }

  return (
    <LiftCard className="surface-panel h-full p-5">
      <a href={href} className="focus-ring block h-full">
        {content}
      </a>
    </LiftCard>
  );
}

function ScopeTile({ icon, label, title, text }: { icon: React.ReactNode; label: string; title: string; text: string }) {
  return (
    <LiftCard className="surface-panel h-full p-6">
      <div className="mb-5 flex items-center justify-between gap-4">
        <div className="grid h-12 w-12 place-items-center rounded-2xl bg-charcoal text-brass">{icon}</div>
        <span className="font-sans-ui rounded-full bg-smoke px-3 py-1 text-xs font-black uppercase tracking-[0.14em] text-cedar">{label}</span>
      </div>
      <h3 className="text-2xl font-black">{title}</h3>
      <p className="font-sans-ui mt-3 leading-7 text-stone">{text}</p>
    </LiftCard>
  );
}
