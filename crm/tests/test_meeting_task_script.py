import ast
import unittest
from pathlib import Path
from textwrap import dedent
from types import SimpleNamespace


def meeting_script():
	path = Path(__file__).resolve().parents[1] / "api" / "meetings.py"
	module = ast.parse(path.read_text(encoding="utf-8"))
	for statement in module.body:
		if isinstance(statement, ast.Assign) and any(
			isinstance(target, ast.Name) and target.id == "MEETING_TASK_SERVER_SCRIPT"
			for target in statement.targets
		):
			return dedent(ast.literal_eval(statement.value.args[0]))
	raise AssertionError("Meeting task script not found")


class Record(dict):
	__getattr__ = dict.get
	__setattr__ = dict.__setitem__

	def insert(self):
		self.name = "TASK-1"
		return self

	def save(self):
		self.saved = True


class MeetingTaskScriptTest(unittest.TestCase):
	def run_script(self, meeting, existing=None):
		writes = []
		task = existing

		def get_doc(*args):
			nonlocal task
			if len(args) == 1:
				task = Record(args[0])
			return task

		db = SimpleNamespace(
			exists=lambda _doctype, name: bool(existing and name == existing.name),
			set_value=lambda *args: writes.append(args),
		)
		exec(meeting_script(), {"doc": meeting, "frappe": SimpleNamespace(db=db, get_doc=get_doc)})
		return task, writes

	def test_standalone_meeting_creates_a_linked_task(self):
		item = Record(name="ITEM-1", action_item="Call customer", status="Open")
		task, writes = self.run_script(Record(name="MEETING-1", title="Planning", action_items=[item]))
		self.assertEqual(task.reference_doctype, "CRM Meeting Minutes")
		self.assertEqual(task.reference_docname, "MEETING-1")
		self.assertEqual(task.custom_meeting, "MEETING-1")
		self.assertEqual(task.status, "Todo")
		self.assertEqual(item.crm_task, "TASK-1")
		self.assertIn(("CRM Meeting Action Item", "ITEM-1", "crm_task", "TASK-1"), writes)

	def test_existing_task_reference_tracks_the_meeting_deal(self):
		item = Record(name="ITEM-1", action_item="Call customer", crm_task="TASK-1")
		existing = Record(name="TASK-1", reference_doctype="CRM Meeting Minutes")
		task, _writes = self.run_script(
			Record(name="MEETING-1", deal="DEAL-1", action_items=[item]), existing
		)
		self.assertEqual(task.reference_doctype, "CRM Deal")
		self.assertEqual(task.reference_docname, "DEAL-1")
		self.assertEqual(task.custom_meeting, "MEETING-1")
		self.assertTrue(task.saved)


if __name__ == "__main__":
	unittest.main()
