import test from "node:test";
import assert from "node:assert/strict";
import { classifyEvent,eventEndMs,eventStartMs,normalizeEventFilters,normalizeNoticeFilters,noticeDeadlinePassed,noticeView,registrationIsOpen,validateEventPayload,validateNoticePayload } from "../../src/lib/domain/events-notices.ts";
import { indiaLocalInstant, parseActivityForm } from "../../src/lib/domain/activity-form.ts";

const instant = (value:string) => Date.parse(value);
const base = {
  kind:"event" as const,schema_version:1 as const,title:"Event",slug:"approved-event",summary:"A confirmed public summary.",body:"One safe text paragraph.",event_type:"competition",
  date_mode:"timed" as const,starts_at:"2030-01-10T10:00:00+05:30",ends_at:"2030-01-10T12:00:00+05:30",start_on:null,end_on:null,timezone:"Asia/Kolkata" as const,
  venue:"Confirmed venue",address:null,directions_url:null,eligibility_text:null,public_contact:"Approved event contact",event_state:"scheduled" as const,status_note:null,
  registration_enabled:true,registration_url:"https://registration.example.org/form",registration_instructions:null,registration_deadline_at:"2030-01-10T09:00:00+05:30",cover_media_id:null,
};

test("event grouping honors strict start and end boundaries and incomplete end time",()=>{
  assert.equal(classifyEvent(base,instant("2030-01-10T04:29:59Z")),"upcoming");
  assert.equal(classifyEvent(base,instant("2030-01-10T04:30:00Z")),"ongoing");
  assert.equal(classifyEvent(base,instant("2030-01-10T06:30:00Z")),"past");
  assert.equal(classifyEvent({...base,ends_at:null},instant("2030-01-10T06:30:00Z")),"started");
});

test("all-day dates use India midnight and inclusive final calendar day",()=>{
  const allDay={...base,date_mode:"all_day" as const,starts_at:null,ends_at:null,start_on:"2026-06-09",end_on:"2026-06-09"};
  assert.equal(new Date(eventStartMs(allDay)!).toISOString(),"2026-06-08T18:30:00.000Z");
  assert.equal(new Date(eventEndMs(allDay)!).toISOString(),"2026-06-09T18:30:00.000Z");
  assert.equal(classifyEvent(allDay,instant("2026-06-09T18:29:59Z")),"ongoing");
  assert.equal(classifyEvent(allDay,instant("2026-06-09T18:30:00Z")),"past");
});

test("registration closes at exact deadline or start and requires an explicit destination",()=>{
  assert.equal(registrationIsOpen(base,instant("2030-01-10T03:29:59Z")),true);
  assert.equal(registrationIsOpen(base,instant("2030-01-10T03:30:00Z")),false);
  assert.equal(registrationIsOpen({...base,registration_deadline_at:null},instant("2030-01-10T04:29:59Z")),true);
  assert.equal(registrationIsOpen({...base,registration_deadline_at:null},instant("2030-01-10T04:30:00Z")),false);
  assert.equal(registrationIsOpen({...base,registration_enabled:false},instant("2030-01-10T03:00:00Z")),false);
  assert.equal(registrationIsOpen({...base,registration_url:null,registration_instructions:null,public_contact:null},instant("2030-01-10T03:00:00Z")),false);
});

test("operational event states override date-derived states",()=>{
  const now=instant("2030-01-10T04:00:00Z");
  assert.equal(classifyEvent({...base,event_state:"cancelled"},now),"cancelled");
  assert.equal(classifyEvent({...base,event_state:"postponed"},now),"postponed");
  assert.equal(classifyEvent({...base,event_state:"completed"},now),"past");
  assert.equal(registrationIsOpen({...base,event_state:"postponed"},now),false);
});

test("registration requires a safe destination and current publication/archive state",()=>{
  const now=instant("2030-01-10T03:00:00Z");
  for(const change of [{is_archived:true},{publication_state:"unpublished"},{registration_url:null},{registration_url:"javascript:alert(1)"},{event_state:"cancelled" as const},{event_state:"completed" as const}]) assert.equal(registrationIsOpen({...base,...change},now),false);
  assert.equal(validateEventPayload({...base,registration_url:null,registration_instructions:"Contact the organizer"},true).success,false);
  assert.equal(validateEventPayload({...base,registration_url:"https://[::1]/form"},true).success,false);
  assert.equal(validateEventPayload({...base,registration_url:"https://169.254.169.254/form"},true).success,false);
});

test("notice publication needs its own approved summary",()=>{
  const notice={kind:"notice",schema_version:1,title:"Notice",slug:"notice",category:"general",body:"Safe text",issued_on:"2030-01-01"};
  assert.equal(validateNoticePayload(notice,false).success,true);
  assert.equal(validateNoticePayload(notice,true).success,false);
  assert.equal(validateNoticePayload({...notice,summary:"Approved summary"},true).success,true);
});

test("India form input rejects normalized invalid dates and keeps optional instants empty",()=>{
  assert.equal(indiaLocalInstant(""),null);
  assert.equal(indiaLocalInstant("2030-02-30T10:00"),"invalid");
  assert.equal(indiaLocalInstant("2030-01-01T24:00"),"invalid");
  assert.equal(indiaLocalInstant("2030-01-10T10:00"),"2030-01-10T04:30:00.000Z");
  const form=new FormData(); form.set("date_mode","timed");form.set("event_state","scheduled");
  assert.equal(parseActivityForm(form,"event").success,true);
  assert.equal(parseActivityForm(form,"event",true).success,false);
  form.set("starts_at","2030-02-30T10:00");
  assert.equal(parseActivityForm(form,"event").success,false);
});

test("notice response deadline is separate from current/archive visibility expiry",()=>{
  const notice={is_archived:false,visibility_expires_at:"2030-01-20T00:00:00Z"};
  const deadline="2030-01-15T12:00:00Z";
  assert.equal(noticeDeadlinePassed(deadline,instant("2030-01-15T11:59:59Z")),false);
  assert.equal(noticeDeadlinePassed(deadline,instant("2030-01-15T12:00:00Z")),true);
  assert.equal(noticeView(notice,instant("2030-01-10T00:00:00Z")),"current");
  assert.equal(noticeView(notice,instant("2030-01-20T00:00:00Z")),"archive");
  assert.equal(noticeView({is_archived:true,visibility_expires_at:null},instant("2020-01-01T00:00:00Z")),"archive");
});

test("filters normalize invalid values to defaults and clamp pages",()=>{
  assert.deepEqual(normalizeEventFilters({group:"bad",page:"0"}),{group:"upcoming",page:1,malformed:true});
  assert.deepEqual(normalizeEventFilters({group:"past",page:"2"}),{group:"past",page:2,malformed:false});
  assert.deepEqual(normalizeNoticeFilters({view:"archive",page:"NaN"}),{view:"archive",page:1,malformed:true});
});

test("publish validation rejects unsafe links and invalid date ranges while drafts may remain incomplete",()=>{
  assert.equal(validateEventPayload({kind:"event",schema_version:1,title:"",slug:"",summary:"",body:"",event_type:"",date_mode:"timed",starts_at:null,ends_at:null,start_on:null,end_on:null,timezone:"Asia/Kolkata",venue:"",event_state:"scheduled",registration_enabled:false},false).success,true);
  assert.equal(validateEventPayload({...base,public_contact:""},true).success,false);
  assert.equal(validateEventPayload(base,true).success,true);
  assert.equal(validateNoticePayload({kind:"notice",schema_version:1,title:"",slug:"",category:"",body:"",issued_on:null},false).success,true);
  assert.equal(validateNoticePayload({kind:"notice",schema_version:1,title:"Notice",slug:"Invalid Slug",category:"general",body:"text",issued_on:"2030-01-01"},true).success,false);
  assert.equal(validateEventPayload({...base,directions_url:"javascript:alert(1)"},true).success,false);
  assert.equal(validateEventPayload({...base,ends_at:"2030-01-10T09:00:00+05:30"},true).success,false);
  assert.equal(validateNoticePayload({kind:"notice",schema_version:1,title:"N",slug:"n",category:"general",body:"text",issued_on:"2030-02-30",official_links:[]},true).success,false);
  assert.equal(validateNoticePayload({kind:"notice",schema_version:1,title:"N",slug:"n",category:"general",body:"text",issued_on:"2030-01-01",official_links:[{label:"unsafe",url:"javascript:alert(1)"}]},true).success,false);
});
