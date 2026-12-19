# Friend request reliability update

This copy includes a frontend polling improvement in `client/src/components/FriendsPage.jsx`.

- Incoming/outgoing requests and friends are refreshed every 5 seconds while the Friends page is visible.
- Returning to the browser tab triggers an immediate refresh.
- Overlapping requests are prevented and polling is stopped when the page unmounts.
- Existing backend endpoints and database records are unchanged.

## Important limitation

This is not a complete fix for a request that is not persisted or is being written/read from different MongoDB databases. If Account B still does not see the request after opening or refreshing Friends, verify that both browser sessions use the same backend URL and that the backend and migration process use the same MongoDB database. No database migration or write operation was performed for this update.

Persistent notifications, notification bell, and server-side real-time delivery are not implemented in this copy yet.

## Apply

Replace the matching `client/src/components/FriendsPage.jsx` in your original project with this version. Keep a backup of the original file first. Restart the Vite frontend (`npm run dev` in `client`).
