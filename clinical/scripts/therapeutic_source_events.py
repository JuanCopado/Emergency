"""Versioned read-only adapter over the EXISTING clinical update queue.

No polling service, remote call, synthetic event insertion or date renewal.
Unknown historical status strings remain unmapped, rather than guessed from
words such as 'review'. Publication detection alone never changes a plan.
"""
import hashlib
import json
from pathlib import Path

ROOT=Path(__file__).resolve().parents[1]
QUEUE=ROOT/"updates/pending-updates.json"
DETECTED={"pending_review","publication_detected"}
REVIEWED={"relevant_change_reviewed","reviewed_change_pending_incorporation"}
INCORPORATED={
    "incorporated", "owner_accepted_reference_applied_release_pending",
    "owner_accepted_content_activated_release_pending",
    "integrated_owner_authorized_reference_review_verified",
    "focused_guideline_review_integrated_human_and_local_protocol_review_pending",
}


def _digest(value):
    return hashlib.sha256(json.dumps(value,ensure_ascii=False,sort_keys=True,separators=(",",":"),allow_nan=False).encode()).hexdigest()


def _text(value):
    return value if isinstance(value,str) and value.strip() else None


def read_events(module_id):
    raw=QUEUE.read_bytes()
    queue=json.loads(raw)
    rows=queue.get("pending_updates")
    if not isinstance(rows,list):
        raise ValueError("invalid canonical source update queue")
    queue_sha=hashlib.sha256(raw).hexdigest()
    events=[];unmapped=[]
    for row in rows:
        modules=row.get("modules",[])
        if row.get("module")!=module_id and not (isinstance(modules,list) and module_id in modules):
            continue
        status=row.get("status")
        state=None
        scope=_text(row.get("scope"))
        source=_text(row.get("new_source")) or _text(row.get("source_url")) or _text(row.get("review_source_url"))
        if status in DETECTED and source:
            state="publication_detected"
        elif (status in REVIEWED and row.get("changes_bedside_action") is True
              and _text(row.get("reviewed_on")) and scope
              and (_text(row.get("review_notes")) or _text(row.get("report")))):
            state="change_reviewed"
        elif status in INCORPORATED and source:
            state="incorporated"
        if state is None:
            unmapped.append({"status":str(status),"record_sha256":_digest(row)})
            continue
        date=(_text(row.get("detected_on")) or _text(row.get("identified_on"))) if state=="publication_detected" else (_text(row.get("reviewed_on")) or _text(row.get("identified_on")))
        version=_text(row.get("new_source_version")) or _text(row.get("source_version"))
        event={"state":state,"module_id":module_id,"source_id":source or "not_available",
            "source_version":version,"event_date":date,"scope":scope,
            "record_status":status,"record_sha256":_digest(row),
            "queue_path":"clinical/updates/pending-updates.json","queue_sha256":queue_sha,
            "requires_review":state=="change_reviewed",
            "message":("Publication is recorded; it has not been incorporated and does not replace a reviewed treatment." if state=="publication_detected" else
                "A relevant clinical change is explicitly recorded as reviewed. Existing edits remain intact; the affected plan requires a new review." if state=="change_reviewed" else
                "Historical incorporated source scope is recorded; this does not imply general clinical release or a newly detected publication.")}
        event["event_id"]=_digest({k:v for k,v in event.items() if k not in {"queue_sha256","message"}})
        events.append(event)
    return {"events":events,"unmapped_records":unmapped,"queue_sha256":queue_sha,
            "monitor_available":False,"adapter_version":"canonical-source-events/1"}


def review_revision(module_id):
    # Do NOT hash the whole queue here: adding a newly detected publication is
    # informative and must not invalidate an unchanged reviewed treatment.
    events=read_events(module_id)["events"]
    reviewed=[{k:v for k,v in event.items() if k not in {"queue_sha256","message"}}
              for event in events if event["state"] in {"change_reviewed","incorporated"}]
    return _digest(reviewed)
