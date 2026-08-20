import Image from "next/image";
import {
  BookOpen,
  Clock,
  ExternalLink,
  HeartHandshake,
  MapPin,
  MessageCircle,
  QrCode,
  ScrollText,
  Users
} from "lucide-react";
import { FloatingChat } from "@/components/FloatingChat";
import { CopyField } from "@/components/CopyField";
import { HeroBackdrop, HeroMenu } from "@/components/HeroExperience";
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
    purpose: item.paymentMethod === "wechat" ? "WeChat" : item.paymentMethod === "alipay" ? "Alipay" : "Giving",
    instructions: item.instructions,
    qrUrl: item.qrImageUrl
  })), ...data.givingItems.map((item) => ({
    id: item.id,
    label: item.label,
    purpose: item.purpose,
    instructions: item.instructions,
    qrUrl: item.qrUrl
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
  // publicSnapshot only returns gatherings that are published and unexpired,
  // so publishing one in the admin is what puts its QR on the homepage. If
  // several are open at once the soonest-starting wins.
  const activeAttendanceSession = [...data.attendanceSessions]
    .sort((a, b) => `${a.eventDate} ${a.startTime}`.localeCompare(`${b.eventDate} ${b.startTime}`))[0];
  const showAttendanceSession = settings.showAttendanceOnHomepage !== false && String(settings.showAttendanceOnHomepage) !== "false" && Boolean(activeAttendanceSession);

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
            Mosaic Christian Community
          </span>
        </a>
      </ScrollHeader>

      <section className="cinematic-grain relative min-h-screen overflow-hidden bg-black px-4 pb-7 pt-20 text-white md:px-6 md:pb-9 md:pt-24">
        <HeroBackdrop />

        <div className="relative z-10 mx-auto flex min-h-[calc(100dvh-6.75rem)] max-w-7xl flex-col items-center justify-between text-center">
          <Reveal className="flex w-full flex-col items-center">
            <HeroMenu />
          </Reveal>

          <Reveal delay={0.18} className="flex w-full flex-col items-center">
            <h1 className="hero-title mt-5 text-center text-[clamp(3.9rem,12vw,10.3rem)] font-black uppercase leading-[0.84] tracking-[-0.04em] text-white md:mt-6">
              <span className="block text-[0.55em] tracking-[-0.02em]">Welcome To</span>
              <span className="block">Mosaic Live</span>
            </h1>
            <span className="mt-5 h-1 w-20 rounded-full bg-brass shadow-[0_0_24px_rgba(198,161,91,0.76)] md:w-24" />
            <p className="font-sans-ui mt-5 max-w-xl text-lg leading-7 text-white/88 md:mt-6 md:text-2xl md:leading-[1.35]">
              {heroSection?.body || "A TRAINING GROUND FOR CHRISTIAN LEADERS"}
            </p>
            {/* The AI bar and the three quick-action buttons used to sit here.
                They now live in the floating Q&A launcher at the bottom-left of
                every page, so the hero is the church's welcome and nothing
                else. */}
          </Reveal>

          <div className="h-8 w-full md:h-10" aria-hidden="true" />
        </div>
      </section>

      <section className="border-y border-black/8 bg-smoke px-4 py-8 md:px-6">
        {/* Two cards, not three. The third was a "Privacy boundary" notice about
            our own data policy -- written for us, not for someone looking up
            what time service starts, and it took a third of the most valuable
            strip on the page. */}
        <div className="font-sans-ui mx-auto grid max-w-7xl gap-4 md:grid-cols-2">
          <Rhythm icon={<Clock />} label={servicesSection?.title || "Service rhythm"} value={servicesSection?.body || data.settings.serviceTimes} />
          <Rhythm icon={<MapPin />} label="Location" value={data.settings.locationAddress || data.settings.location}>
            {(data.settings.locationAddress || data.settings.locationAddressZh) && (
              <CopyField
                className="mt-3"
                value={data.settings.locationAddressZh || ""}
                copyValue={[data.settings.locationAddress, data.settings.locationAddressZh].filter(Boolean).join("\n")}
                copyLabel="Copy the church address in English and Chinese"
              />
            )}
          </Rhythm>
        </div>
      </section>

      {showAttendanceSession && activeAttendanceSession && (
        <section id="attendance" className="bg-ivory px-4 py-16 md:px-6">
          <div className="mx-auto grid max-w-7xl gap-8 rounded-[2rem] bg-white p-6 shadow-soft md:grid-cols-[220px_1fr_auto] md:items-center md:p-8">
            <div className="grid place-items-center">
              <GeneratedQrCode
                value={`https://mosaic-live-creaqtech.vercel.app/attendance/check-in?token=${encodeURIComponent(activeAttendanceSession.qrToken)}`}
                label={`${activeAttendanceSession.title} attendance QR`}
                size={200}
              />
            </div>
            <div>
              <p className="font-sans-ui text-sm font-black uppercase tracking-[0.18em] text-cedar">Service Attendance Check-In</p>
              <h2 className="mt-3 text-4xl font-black text-ink">{activeAttendanceSession.title}</h2>
              <p className="font-sans-ui mt-3 leading-7 text-stone">
                {activeAttendanceSession.sessionType.replaceAll("_", " ")} | {activeAttendanceSession.eventDate} {activeAttendanceSession.startTime || ""} | {activeAttendanceSession.location || data.settings.location}
              </p>
              <p className="font-sans-ui mt-2 text-sm font-semibold text-ink/60">Scan this QR code during service to check in.</p>
            </div>
            <a href={`/attendance/check-in?token=${encodeURIComponent(activeAttendanceSession.qrToken)}`} className="focus-ring inline-flex min-h-11 items-center justify-center rounded-full bg-moss px-5 font-sans-ui font-bold text-white transition-[transform,background-color] duration-200 hover:bg-cedar active:scale-[0.96]">
              Open Check-In
            </a>
          </div>
        </section>
      )}

      <section id="connect" className="bg-ivory px-4 py-20 md:px-6">
        <div className="mx-auto max-w-7xl">
          <Reveal>
            <SectionIntro
              center
              eyebrow="Connect"
              title="Connect With Mosaic Live"
              text="Start the next step from the public site while private member and follow-up details stay inside the admin system."
            />
          </Reveal>
          <div className="mt-10 grid gap-4 md:grid-cols-3">
            <ConnectAction
              icon={<QrCode />}
              label="I'm a First-Timer"
              text={showFirstTimerForm ? "Scan or fill the active first-timer form for today's service." : "Share your details with the follow-up team."}
              href={showFirstTimerForm && activeFirstTimerForm ? `/first-timer/${activeFirstTimerForm.qrToken}` : "/first-timer"}
            />
            <ConnectAction
              icon={<Users />}
              label="Create Member Profile"
              text="Submit your profile privately for admin review and follow-up."
              href="/membership/create"
            />
            {/* "Mark Attendance" used to sit here, pointing at the same link as
                the QR section two screens above. The visit/prayer route had a
                whole section of its own whose only payload was this link. */}
            <ConnectAction
              icon={<MessageCircle />}
              label="Plan a Visit or Ask for Prayer"
              text="Send a note to the follow-up team, with service times and directions."
              href="/visit"
            />
          </div>
        </div>
      </section>

      {data.events.length > 0 && (
      <section id="events" className="px-4 py-20 md:px-6">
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
      <section id="departments" className="bg-charcoal px-4 py-20 text-white md:px-6">
        <div className="mx-auto max-w-7xl">
          <Reveal>
            <div className="mb-10">
              <SectionIntro center inverse eyebrow={departmentsSection?.subtitle || "Departments"} title={departmentsSection?.title || "Ministry teams with visible purpose"} text={departmentsSection?.body || "Each department gets a simple public profile while admin-managed details stay protected inside the dashboard."} />
            </div>
          </Reveal>
          <div className="grid gap-4 md:grid-cols-3">
            {data.departments.slice(0, 3).map((department, index) => (
              <Reveal key={department.id} delay={index * 0.05}>
                <LiftCard className="h-full bg-white/[0.055] p-6 shadow-[inset_0_1px_0_rgba(255,255,255,0.09),0_22px_70px_rgba(0,0,0,0.24)] backdrop-blur">
                  <h3 className="text-3xl font-black">{department.name}</h3>
                  <p className="font-sans-ui mt-4 leading-7 text-white/70">{department.purpose}</p>
                  <p className="font-sans-ui mt-6 text-sm font-bold text-brass">{department.meetingSchedule}</p>
                </LiftCard>
              </Reveal>
            ))}
          </div>
        </div>
      </section>
      )}

      <section id="bible" className="px-4 py-20 md:px-6">
        <div className="mx-auto grid max-w-7xl gap-6 lg:grid-cols-[1.1fr_0.9fr]">
          <Reveal>
            <div className="relative min-h-[420px] overflow-hidden bg-charcoal p-8 text-white shadow-glass">
              <Image src="/website-bg4.png" alt="MCC church building" fill sizes="(max-width: 1024px) 100vw, 55vw" className="-z-10 object-cover opacity-46" />
              <div className="absolute inset-0 -z-10 bg-[linear-gradient(90deg,rgba(34,34,32,0.82),rgba(34,34,32,0.48))]" />
              <BookOpen className="mb-8 text-brass" size={34} aria-hidden="true" />
              <p className="font-sans-ui text-sm font-bold uppercase tracking-[0.22em] text-brass">{bibleSection?.subtitle || "Bible Plan"}</p>
              <h2 className="mt-4 max-w-xl text-5xl font-black leading-tight">{bibleSection?.title || "Daily scripture rhythm for the whole church."}</h2>
              <p className="font-sans-ui mt-5 max-w-xl text-lg leading-8 text-white/76">
                {bibleSection?.body || `${data.bibleReadings[0]?.readings || "Reading plan pending"} begins the visible reading plan, supported by weekly reflection and action.`}
              </p>
            </div>
          </Reveal>
          {/* Two hardcoded blocks describing the platform ("Church reminders",
              "Community care") lived here. They said nothing about this church
              and nobody outside the project read them.

              Giving now sits in this column, beside the scripture card, rather
              than in a section of its own two screens further down. */}
          <div className="grid h-full content-start gap-4">
            {affirmation && (
              <Reveal delay={0.08}>
                <FeatureBlock
                  icon={<HeartHandshake />}
                  title={affirmation.monthlyTheme?.trim() || "This week"}
                  text={affirmation.weeklyAffirmation}
                />
              </Reveal>
            )}

            {givingCards.length > 0 && (
              <div id="giving" className="grid gap-4">
                <Reveal delay={0.12}>
                  <div>
                    <p className="font-sans-ui text-sm font-bold uppercase tracking-[0.22em] text-cedar">
                      {givingSection?.subtitle || "Giving"}
                    </p>
                    {/* Fixed heading rather than givingSection.title, which holds
                        "External QR instructions, clearly separated from
                        payments." -- an explanation of the software's legal
                        position, written for us, shown to someone who only wants
                        to know how to give. Editable copy returns the moment
                        that row says something a giver needs. */}
                    <h2 className="mt-2 text-3xl font-black leading-tight text-ink">Giving and offering</h2>
                  </div>
                </Reveal>
                <div className={`grid gap-4${givingCards.length > 1 ? " sm:grid-cols-2" : ""}`}>
                  {givingCards.map((qr, index) => (
                    <Reveal key={qr.id} delay={0.16 + index * 0.05}>
                      <LiftCard className="surface-panel h-full p-5">
                        <QrCode className="text-brass" aria-hidden="true" />
                        <h3 className="mt-4 text-xl font-black">{qr.label}</h3>
                        <p className="font-sans-ui mt-1 text-sm font-bold uppercase tracking-[0.14em] text-cedar">{qr.purpose}</p>
                        {qr.qrUrl && (
                          <img
                            src={qr.qrUrl}
                            alt={`${qr.label} QR`}
                            className="mt-4 max-h-48 rounded-2xl bg-white object-contain p-2"
                          />
                        )}
                        {/* qr.instructions currently reads "External QR display
                            only. No payment is processed in Mosaic Live." --
                            the same platform disclaimer as the heading above.
                            Hidden until that field carries an instruction for
                            the giver, e.g. which app to scan in. */}
                      </LiftCard>
                    </Reveal>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Sections with nothing in them are not rendered at all. A full screen
          reading "Resources pending approval" makes the site look abandoned;
          a shorter page does not. The business tile that used to sit here read
          from `businesses`, which is hardcoded [] in the store and could never
          render anything. */}
      {approvedResources.length > 0 && (
        <section id="resources" className="bg-smoke px-4 py-20 md:px-6">
          <div className="mx-auto grid max-w-7xl gap-10 lg:grid-cols-[0.78fr_1.22fr]">
            <Reveal>
              <SectionIntro
                eyebrow="Resources"
                title={resourcesSection?.title || "Church resources"}
                text={resourcesSection?.body || "Study notes, books, and member support listings approved by church leadership."}
              />
            </Reveal>
            <div className="grid gap-4 md:grid-cols-2">
              {approvedResources.slice(0, 3).map((resource, index) => (
                <Reveal key={resource.id} delay={index * 0.05}>
                  <ScopeTile icon={<ScrollText />} label={resource.accessType.replace("_", " ")} title={resource.title} text={resource.description} />
                </Reveal>
              ))}
            </div>
          </div>
        </section>
      )}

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
            <LogoPlate footer />
            <p className="font-sans-ui mt-5 max-w-md leading-7 text-white/66">
              Mosaic Live is the digital layer for church communication, spiritual rhythm, visitor care, and admin operations.
            </p>
          </div>
          <div className="font-sans-ui">
            <h3 className="text-xs font-black uppercase tracking-[0.18em] text-white/45">Church links</h3>
            {/* min-h-11: these were 24px tall, under the 44px a thumb needs. */}
            <div className="mt-3 grid text-white/70">
              <a href="/events" className="focus-ring flex min-h-11 items-center transition-colors duration-200 hover:text-white">Events</a>
              <a href="/departments" className="focus-ring flex min-h-11 items-center transition-colors duration-200 hover:text-white">Departments</a>
              <a href="/bible-plan" className="focus-ring flex min-h-11 items-center transition-colors duration-200 hover:text-white">Bible Plan</a>
              <a href="/resources" className="focus-ring flex min-h-11 items-center transition-colors duration-200 hover:text-white">Resources</a>
              <a href="/giving" className="focus-ring flex min-h-11 items-center transition-colors duration-200 hover:text-white">Giving</a>
              <a href="/visit" className="focus-ring flex min-h-11 items-center transition-colors duration-200 hover:text-white">Visit</a>
            </div>
          </div>
          <div className="font-sans-ui">
            <h3 className="text-xs font-black uppercase tracking-[0.18em] text-white/45">Platform</h3>
            <p className="mt-4 leading-7 text-white/68">{footerSection?.body || "Built and supported by CreaQ Technologies for Mosaic Live."}</p>
            <a className="focus-ring mt-3 inline-flex min-h-11 items-center gap-2 font-semibold text-brass transition-colors duration-200 hover:text-white" href="/admin">
              Admin Portal <ExternalLink size={15} aria-hidden="true" />
            </a>
          </div>
        </div>
      </footer>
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
      <h2 className={`mt-3 text-4xl font-black leading-tight md:text-5xl ${inverse ? "text-white" : "text-ink"}`}>{title}</h2>
      <p className={`font-sans-ui mt-4 text-lg leading-8 ${inverse ? "text-white/68" : "text-stone"}`}>{text}</p>
    </div>
  );
}

function Rhythm({ icon, label, value, children }: { icon: React.ReactNode; label: string; value: string; children?: React.ReactNode }) {
  return (
    <div className="surface-panel flex gap-4 p-5">
      <div className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-charcoal text-brass">{icon}</div>
      <div className="min-w-0">
        <p className="text-xs font-black uppercase tracking-[0.18em] text-cedar">{label}</p>
        <p className="mt-2 leading-7 text-stone">{value}</p>
        {children}
      </div>
    </div>
  );
}

function FeatureBlock({ icon, title, text }: { icon: React.ReactNode; title: string; text: string }) {
  return (
    <LiftCard className="surface-panel h-full p-6">
      <div className="mb-5 text-brass">{icon}</div>
      <h3 className="text-2xl font-black">{title}</h3>
      <p className="font-sans-ui mt-3 leading-7 text-stone">{text}</p>
    </LiftCard>
  );
}

function ConnectAction({ icon, label, text, href, disabled = false }: { icon: React.ReactNode; label: string; text: string; href: string; disabled?: boolean }) {
  const content = (
    <>
      <div className="mb-5 grid h-12 w-12 place-items-center rounded-2xl bg-charcoal text-brass">{icon}</div>
      <h3 className="text-xl font-black leading-tight">{label}</h3>
      <p className="font-sans-ui mt-3 text-sm leading-6 text-stone">{text}</p>
      <span className={`font-sans-ui mt-5 inline-flex min-h-10 items-center justify-center rounded-full px-4 text-sm font-bold ${disabled ? "bg-smoke text-stone" : "bg-moss text-white"}`}>
        {disabled ? "Not active" : "Open"}
      </span>
    </>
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
