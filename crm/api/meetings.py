from textwrap import dedent

import frappe
from frappe.model.document import Document


MEETING_TASK_SERVER_SCRIPT_NAME = "Create CRM Tasks from Meeting Action Items"
MEETING_TASK_SERVER_SCRIPT = dedent(
	'''\
	action_items = doc.get("action_items") or []
	reference_doctype = None
	reference_docname = None

	if doc.get("deal"):
	    reference_doctype = "CRM Deal"
	    reference_docname = doc.get("deal")
	elif doc.get("lead"):
	    reference_doctype = "CRM Lead"
	    reference_docname = doc.get("lead")
	elif doc.get("organization"):
	    reference_doctype = "CRM Organization"
	    reference_docname = doc.get("organization")

	status_map = {
	    "Open": "Todo",
	    "In Progress": "In Progress",
	    "Completed": "Done",
	    "Cancelled": "Canceled",
	}
	action_items_waiting_for_link = False

	for item in action_items:
	    action_text = (item.get("action_item") or "").strip()
	    if not action_text:
	        continue

	    task_title = action_text
	    if len(task_title) > 140:
	        task_title = task_title[:137] + "..."

	    due_date = None
	    if item.get("due_date"):
	        due_date = str(item.get("due_date")) + " 23:59:59"

	    priority = item.get("priority") or "Medium"
	    existing_task = item.get("crm_task") and frappe.db.exists("CRM Task", item.get("crm_task"))

	    if existing_task:
	        task = frappe.get_doc("CRM Task", item.get("crm_task"))
	        task.title = task_title
	        task.assigned_to = item.get("assigned_to") or None
	        task.due_date = due_date
	        task.priority = priority
	        task.custom_meeting = doc.name
	        if reference_doctype:
	            task.reference_doctype = reference_doctype
	            task.reference_docname = reference_docname
	        task.save()
	    elif reference_doctype:
	        description_text = action_text.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")
	        meeting_title = (
	            (doc.get("title") or doc.name)
	            .replace("&", "&amp;")
	            .replace("<", "&lt;")
	            .replace(">", "&gt;")
	        )
	        task_description = "<p>Action point from meeting " + meeting_title + ":</p><p>" + description_text + "</p>"
	        task = frappe.get_doc({
	            "doctype": "CRM Task",
	            "title": task_title,
	            "priority": priority,
	            "reference_doctype": reference_doctype,
	            "reference_docname": reference_docname,
	            "custom_meeting": doc.name,
	            "assigned_to": item.get("assigned_to") or None,
	            "status": status_map.get(item.get("status") or "Open", "Todo"),
	            "due_date": due_date,
	            "description": task_description,
	        }).insert()
	        item.crm_task = task.name
	        frappe.db.set_value("CRM Meeting Action Item", item.name, "crm_task", task.name)
	    else:
	        action_items_waiting_for_link = True

	if action_items_waiting_for_link:
	    frappe.msgprint("Some action items were not made into CRM Tasks because this meeting has no linked Deal, Organization, or Lead.")
	'''
)


def link_task_to_meeting(doc: Document, method: str | None = None):
	if (
		doc.get("reference_doctype") == "CRM Meeting Minutes"
		and doc.get("reference_docname")
		and doc.meta.has_field("custom_meeting")
	):
		doc.custom_meeting = doc.reference_docname


def update_meeting_task_server_script():
	if not frappe.db.exists("Server Script", MEETING_TASK_SERVER_SCRIPT_NAME):
		return

	server_script = frappe.get_doc("Server Script", MEETING_TASK_SERVER_SCRIPT_NAME)
	if server_script.reference_doctype != "CRM Meeting Minutes" or server_script.doctype_event != "After Save":
		frappe.throw(
			f"Server Script {MEETING_TASK_SERVER_SCRIPT_NAME} no longer matches the expected Meeting event."
		)
	if server_script.script != MEETING_TASK_SERVER_SCRIPT:
		server_script.script = MEETING_TASK_SERVER_SCRIPT
		server_script.save(ignore_permissions=True)
