"use client";


import { UploadField } from "../UploadField";
import { actionKey } from "@/lib/adminClient";
import { useAdminTab } from "./AdminTabContext";
import { EditableList, Field, FormHeader, SaveButton, Select, StatusSelect, TextArea } from "./fields";

/**
 * The public-content CRUD tabs.
 *
 * These were six of the fifteen inline `{activeTab === "X" && ...}` blocks in
 * AdminPanel.tsx. The JSX is unchanged from when it was inline -- it reads db,
 * saveForm, saveRecord and getActionPhase out of AdminTabContext instead of
 * closing over them, which is what let the move be mechanical.
 */

export function SiteContentTab() {
  const { db, saveRecord, saveForm, getActionPhase } = useAdminTab();
  return (
        <section className="grid gap-4">
          {db.siteSections.map((section) => (
            <form
              key={section.id}
              onSubmit={(event) =>
                saveForm(event, "siteSections", section.id, (values) => ({
                  title: values.title,
                  subtitle: values.subtitle,
                  body: values.body,
                  status: values.status,
                  sortOrder: Number(values.sortOrder || section.sortOrder),
                  metadata: {
                    ...section.metadata,
                    aiPrompt: values.aiPrompt,
                    buttonLabel: values.buttonLabel,
                    buttonHref: values.buttonHref,
                    secondaryButtonLabel: values.secondaryButtonLabel,
                    secondaryButtonHref: values.secondaryButtonHref,
                    tertiaryButtonLabel: values.tertiaryButtonLabel,
                    tertiaryButtonHref: values.tertiaryButtonHref,
                    imageUrl: values.imageUrl,
                    sortOrder: Number(values.sortOrder || section.sortOrder)
                  }
                }))
              }
              className="glass-panel rounded-3xl p-5"
            >
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-clay">{section.key.replace("_", " / ")}</p>
              <div className="grid gap-3 md:grid-cols-2">
                <Field name="title" label="Title" defaultValue={section.title} />
                <Field name="subtitle" label="Subtitle" defaultValue={section.subtitle} />
              </div>
              <TextArea name="body" label="Body" defaultValue={section.body} />
              <div className="grid gap-3 md:grid-cols-2">
                <Field name="buttonLabel" label="Primary button label" defaultValue={String(section.metadata?.buttonLabel || "")} />
                <Field name="buttonHref" label="Primary button action/link" defaultValue={String(section.metadata?.buttonHref || "")} />
                <Field name="secondaryButtonLabel" label="Second button label" defaultValue={String(section.metadata?.secondaryButtonLabel || "")} />
                <Field name="secondaryButtonHref" label="Second button action/link" defaultValue={String(section.metadata?.secondaryButtonHref || "")} />
                <Field name="tertiaryButtonLabel" label="Third button label" defaultValue={String(section.metadata?.tertiaryButtonLabel || "")} />
                <Field name="tertiaryButtonHref" label="Third button action/link" defaultValue={String(section.metadata?.tertiaryButtonHref || "")} />
                <Field name="imageUrl" label="Image/media URL" defaultValue={String(section.metadata?.imageUrl || "")} />
                <Field name="aiPrompt" label="AI chat intro/copy" defaultValue={String(section.metadata?.aiPrompt || "")} />
                <Field name="sortOrder" label="Sort order" defaultValue={String(section.sortOrder)} type="number" />
                <StatusSelect defaultValue={section.status} />
              </div>
              <SaveButton phase={getActionPhase("save", "siteSections", section.id)} />
            </form>
          ))}
        </section>
  );
}

export function EventsTab() {
  const { db, saveRecord, saveForm, getActionPhase } = useAdminTab();
  return (
        <EditableList title="Events and yearly calendar" onCreate={() => saveRecord("events", undefined, { title: "New Event", description: "", date: new Date().toISOString().slice(0, 10), time: "", startsAt: "", endsAt: "", location: "", category: "Church", eventType: "service", visibility: "public", displayOnHomepage: false, recurrence: "none", recurrenceRule: "", imageUrl: "", status: "draft", reminder: "" })} phase={getActionPhase("create", "events")}>
          {db.events.map((event) => (
            <form key={event.id} onSubmit={(submitEvent) => saveForm(submitEvent, "events", event.id)} className="glass-panel rounded-3xl p-5">
              <FormHeader title={event.title} status={event.status} deletePhase={getActionPhase("delete", "events", event.id)} onDelete={() => saveRecord("events", event.id, {}, "delete", actionKey("delete", "events", event.id))} />
              <Field name="title" label="Title" defaultValue={event.title} />
              <TextArea name="description" label="Description" defaultValue={event.description} />
              <div className="grid gap-3 md:grid-cols-4">
                <Field name="date" label="Date" defaultValue={event.date} type="date" />
                <Field name="time" label="Time" defaultValue={event.time} />
                <Field name="category" label="Category" defaultValue={event.category} />
                <Select name="recurrence" label="Recurring" defaultValue={event.recurrence} options={["none", "weekly", "monthly", "yearly"]} />
              </div>
              <div className="grid gap-3 md:grid-cols-4">
                <Field name="startsAt" label="Starts at" defaultValue={event.startsAt || ""} />
                <Field name="endsAt" label="Ends at" defaultValue={event.endsAt || ""} />
                <Select name="visibility" label="Visibility" defaultValue={event.visibility || "public"} options={["public", "private", "admin_only"]} />
                <Select name="displayOnHomepage" label="Show on homepage" defaultValue={String(event.displayOnHomepage || false)} options={["false", "true"]} />
              </div>
              <div className="grid gap-3 md:grid-cols-2">
                <Field name="eventType" label="Event type" defaultValue={event.eventType || event.category} />
                <Field name="recurrenceRule" label="Recurrence rule" defaultValue={event.recurrenceRule || ""} />
              </div>
              <Field name="location" label="Location" defaultValue={event.location} />
              <UploadField name="imageUrl" label="Event image/flyer upload" defaultValue={event.imageUrl || ""} linkedTable="events" linkedRecordId={event.id} visibility="public" />
              <Field name="reminder" label="Reminder notes" defaultValue={event.reminder} />
              <StatusSelect defaultValue={event.status} />
              <SaveButton phase={getActionPhase("save", "events", event.id)} />
            </form>
          ))}
        </EditableList>
  );
}

export function DepartmentsTab() {
  const { db, saveRecord, saveForm, getActionPhase } = useAdminTab();
  return (
        <EditableList title="Departments" onCreate={() => saveRecord("departments", undefined, { name: "New Department", leader: "Leader pending", purpose: "", meetingSchedule: "", imageUrl: "", status: "draft" })} phase={getActionPhase("create", "departments")}>
          {db.departments.map((department) => (
            <form key={department.id} onSubmit={(event) => saveForm(event, "departments", department.id)} className="glass-panel rounded-3xl p-5">
              <FormHeader title={department.name} status={department.status} deletePhase={getActionPhase("delete", "departments", department.id)} onDelete={() => saveRecord("departments", department.id, {}, "delete", actionKey("delete", "departments", department.id))} />
              <Field name="name" label="Name" defaultValue={department.name} />
              <Field name="leader" label="Leader" defaultValue={department.leader} />
              <TextArea name="purpose" label="Purpose" defaultValue={department.purpose} />
              <Field name="meetingSchedule" label="Meeting schedule" defaultValue={department.meetingSchedule} />
              <UploadField name="imageUrl" label="Department image upload" defaultValue={department.imageUrl || ""} linkedTable="departments" linkedRecordId={department.id} visibility="public" />
              <StatusSelect defaultValue={department.status} />
              <SaveButton phase={getActionPhase("save", "departments", department.id)} />
            </form>
          ))}
        </EditableList>
  );
}

export function BiblePlanTab() {
  const { db, saveRecord, saveForm, getActionPhase } = useAdminTab();
  return (
        <EditableList title="Bible Plan" onCreate={() => saveRecord("bibleReadings", undefined, { title: "New Bible Plan", day: db.bibleReadings.length + 1, date: "", readings: "", reflection: "", monthlyTheme: "", weeklyAffirmation: "", prayerFocus: "", actionStep: "", status: "draft" })} phase={getActionPhase("create", "bibleReadings")}>
          {db.bibleReadings.map((reading) => (
            <form key={reading.id} onSubmit={(event) => saveForm(event, "bibleReadings", reading.id, (values) => ({ ...values, day: Number(values.day || reading.day) }))} className="glass-panel rounded-3xl p-5">
              <FormHeader title={reading.title} status={reading.status} deletePhase={getActionPhase("delete", "bibleReadings", reading.id)} onDelete={() => saveRecord("bibleReadings", reading.id, {}, "delete", actionKey("delete", "bibleReadings", reading.id))} />
              <div className="grid gap-3 md:grid-cols-3">
                <Field name="title" label="Title" defaultValue={reading.title} />
                <Field name="day" label="Day" defaultValue={String(reading.day)} type="number" />
                <Field name="date" label="Date" defaultValue={reading.date} type="date" />
              </div>
              <TextArea name="readings" label="Reading text" defaultValue={reading.readings} />
              <TextArea name="reflection" label="Reflection" defaultValue={reading.reflection} />
              <div className="grid gap-3 md:grid-cols-2">
                <Field name="monthlyTheme" label="Monthly theme" defaultValue={reading.monthlyTheme} />
                <Field name="weeklyAffirmation" label="Weekly affirmation" defaultValue={reading.weeklyAffirmation} />
                <Field name="prayerFocus" label="Prayer focus" defaultValue={reading.prayerFocus} />
                <Field name="actionStep" label="Action step" defaultValue={reading.actionStep} />
              </div>
              <StatusSelect defaultValue={reading.status} />
              <SaveButton phase={getActionPhase("save", "bibleReadings", reading.id)} />
            </form>
          ))}
        </EditableList>
  );
}

export function ResourcesTab() {
  const { db, saveRecord, saveForm, getActionPhase } = useAdminTab();
  return (
          <EditableList title="Resources" onCreate={() => saveRecord("resources", undefined, { title: "New Resource", type: "document", accessType: "public", description: "", url: "", fileUrl: "", imageUrl: "", status: "draft" })} phase={getActionPhase("create", "resources")}>
          {db.resources.map((resource) => (
            <form key={resource.id} onSubmit={(event) => saveForm(event, "resources", resource.id)} className="glass-panel rounded-3xl p-5">
              <FormHeader title={resource.title} status={resource.status} deletePhase={getActionPhase("delete", "resources", resource.id)} onDelete={() => saveRecord("resources", resource.id, {}, "delete", actionKey("delete", "resources", resource.id))} />
              <Field name="title" label="Title" defaultValue={resource.title} />
              <div className="grid gap-3 md:grid-cols-2">
                <Select name="type" label="Type" defaultValue={resource.type} options={["document", "book", "sermon", "bible_study", "department", "leadership"]} />
                <Select name="accessType" label="Access" defaultValue={resource.accessType} options={["public", "free", "external_payment", "restricted"]} />
              </div>
              <Field name="url" label="External link URL" defaultValue={resource.url || ""} />
              <UploadField name="fileUrl" label="Resource file upload" defaultValue={resource.fileUrl || ""} linkedTable="resources" linkedRecordId={resource.id} visibility={resource.status === "published" ? "public" : "admin_only"} />
              <UploadField name="imageUrl" label="Resource image upload" defaultValue={resource.imageUrl || ""} linkedTable="resources" linkedRecordId={resource.id} visibility={resource.status === "published" ? "public" : "admin_only"} />
              <TextArea name="description" label="Description" defaultValue={resource.description} />
              <StatusSelect defaultValue={resource.status} />
              <SaveButton phase={getActionPhase("save", "resources", resource.id)} />
            </form>
          ))}
        </EditableList>
  );
}

export function GivingTab() {
  const { db, saveRecord, saveForm, getActionPhase } = useAdminTab();
  return (
        <EditableList title="Giving" onCreate={() => saveRecord("givingItems", undefined, { label: "New Giving Item", purpose: "", instructions: "External payment instruction only. No payment is processed inside Mosaic Live.", imageHint: "", qrUrl: "", status: "draft" })} phase={getActionPhase("create", "givingItems")}>
          <p className="rounded-2xl bg-white p-4 text-sm font-semibold leading-6 text-ink/70 shadow-soft">
            Disclaimer: Mosaic Live displays giving instructions only. No payment is processed inside the platform.
          </p>
          {db.givingItems.map((item) => (
            <form key={item.id} onSubmit={(event) => saveForm(event, "givingItems", item.id)} className="glass-panel rounded-3xl p-5">
              <FormHeader title={item.label} status={item.status} deletePhase={getActionPhase("delete", "givingItems", item.id)} onDelete={() => saveRecord("givingItems", item.id, {}, "delete", actionKey("delete", "givingItems", item.id))} />
              <Field name="label" label="Label" defaultValue={item.label} />
              <Field name="purpose" label="Purpose" defaultValue={item.purpose} />
              <TextArea name="instructions" label="External payment instructions" defaultValue={item.instructions} />
              <UploadField name="qrUrl" label="Giving QR image upload" defaultValue={item.qrUrl || item.imageHint} linkedTable="giving_items" linkedRecordId={item.id} visibility="public" />
              <Field name="imageHint" label="QR note" defaultValue={item.imageHint} />
              <StatusSelect defaultValue={item.status} />
              <SaveButton phase={getActionPhase("save", "givingItems", item.id)} />
            </form>
          ))}
        </EditableList>
  );
}
