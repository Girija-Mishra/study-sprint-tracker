# Roadmap data retention

The Roadmaps page and `/api/roadmaps` route are currently removed from the
application. The `StudyRoadmap` model and the ownership-migration handling for
the `studyroadmaps` collection are intentionally retained. Existing roadmap
records are not deleted or modified, and no database migration is required for
this UI removal.

The roadmap controller, curriculum generator, and their tests remain in the
server for now, but the application does not mount their API routes.
