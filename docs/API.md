# API documentation

Base address: `http://localhost:4000/api`

| Method and address | Access | Purpose |
|---|---|---|
| [`POST /auth/login`](#log-in) | Everyone | Log in |
| [`GET /auth/me`](#current-user) | Logged in | Current user |
| [`POST /auth/logout`](#log-out) | Logged in | Log out |
| [`GET /events/public`](#list-published-events) | Everyone | Published events in a timezone |
| [`POST /events`](#add-an-event) | Logged in | Add an event with photos |
| [`GET /events`](#list-all-events) | Admin | All events with filters |
| [`DELETE /events/:id`](#delete-temporarily) | Creator or admin | Delete temporarily |
| [`POST /events/:id/restore`](#restore) | Admin | Restore |
| [`DELETE /events/:id/permanent`](#delete-permanently) | Admin | Delete permanently |
| [`GET /categories`](#list-categories) | Logged in | Nested categories |
| [`POST /categories`](#add-a-category) | Admin | Add a category |
| [`GET /health`](#health) | Everyone | Check the server and database |

Send the token of the login with every API that needs one:

```
Authorization: Bearer <token>
```

## Errors

Every error has the same shape. `code` is present for special cases, and `errors` has
one message for each invalid field.

```json
{
  "success": false,
  "message": "Validation failed",
  "errors": [
    { "field": "title", "message": "Title must have at least 3 characters" },
    { "field": "photos", "message": "Add at least one photo" }
  ]
}
```

| Status | Meaning |
|---|---|
| 400 | Invalid input |
| 401 | Not logged in. `code` is `UNAUTHENTICATED`, `INVALID_CREDENTIALS`, `TOKEN_EXPIRED`, `SESSION_REPLACED` or `SESSION_ENDED` |
| 403 | Logged in, but not allowed |
| 404 | Not found |
| 409 | Conflict, for example a repeated category name |
| 413, 415 | Request or photo too large, or a format that is not supported |
| 429 | Too many failed logins |
| 500 | Unexpected problem. Details are only in the server log |
| 503 | The database is not available |

## Login

### Log in

`POST /auth/login`

```json
{ "username": "admin", "password": "<password>" }
```

Answer `200`:

```json
{
  "success": true,
  "data": {
    "token": "<token>",
    "user": {
      "id": 1,
      "name": "Portal Admin",
      "username": "admin",
      "role": "admin",
      "timeZone": "Asia/Kolkata"
    }
  }
}
```

A new login ends the previous one. The next request with the older token gets `401`:

```json
{
  "success": false,
  "message": "You were logged out because your account was used to log in from another browser.",
  "code": "SESSION_REPLACED"
}
```

### Current user

`GET /auth/me` returns the same `user` object as the login, in `data`.

### Log out

`POST /auth/logout`

```json
{ "success": true, "message": "Logged out" }
```

### Live messages

Connect with Socket.io to the same server and send the token:

```js
const socket = io('http://localhost:4000', { auth: { token } });
socket.on('session:ended', ({ code, message }) => {
  // The login was replaced or ended. Show the message and the login page.
});
```

| Event | When |
|---|---|
| `session:ready` | The token was accepted |
| `session:ended` | The login was replaced, ended or not valid. The server then disconnects |

## Events

### List published events

`GET /events/public?timeZone=Europe/London&page=1&limit=10`

| Parameter | Rules |
|---|---|
| `timeZone` | IANA timezone name. `UTC` if left out |
| `page` | 1 or more. 1 if left out |
| `limit` | 1 to 50. 10 if left out |

Returns events whose publish time has passed and that are not deleted, newest first.

```json
{
  "success": true,
  "data": [
    {
      "id": 2,
      "title": "Street food festival",
      "description": "Food stalls from ten local kitchens.",
      "category": { "id": 1, "name": "Entertainment" },
      "photos": [
        {
          "id": 9,
          "url": "/uploads/807ec88a-d151-48d0-a37b-d168f461d91b.png",
          "originalName": "dance.png",
          "mimeType": "image/png",
          "size": 24280
        }
      ],
      "publishAt": "2027-01-01T12:30:00.000Z",
      "timeZone": "Asia/Kolkata",
      "localTime": {
        "timeZone": "Europe/London",
        "dateTime": "2027-01-01T12:30:00+00:00",
        "text": "1 Jan 2027, 12:30 PM GMT"
      }
    }
  ],
  "pagination": { "page": 1, "limit": 10, "total": 1, "totalPages": 1 }
}
```

`publishAt` is the saved UTC time and `timeZone` is the timezone it was scheduled in.
`localTime` is the same moment in the requested timezone.

### Add an event

`POST /events` with `multipart/form-data`

| Field | Rules |
|---|---|
| `title` | 3 to 150 characters |
| `description` | 10 to 5000 characters |
| `categoryId` | ID of an existing category |
| `publishAt` | Local date and time without an offset, for example `2027-01-10T18:00` |
| `timeZone` | IANA timezone name of `publishAt`, for example `Asia/Kolkata` |
| `photos` | 1 to 10 JPEG, PNG or WebP files, up to 5 MB each. Repeat the field for each file |

```
curl http://localhost:4000/api/events \
  -H "Authorization: Bearer <token>" \
  -F title="Street food festival" \
  -F description="Food stalls from ten local kitchens." \
  -F categoryId=1 \
  -F publishAt=2027-01-10T18:00 \
  -F timeZone=Asia/Kolkata \
  -F "photos=@scripts/sample-photos/dance.png;type=image/png" \
  -F "photos=@scripts/sample-photos/concert.png;type=image/png"
```

Answer `201`, with the event in `data` in the same form as in the public list. A publish
time in the past is allowed and makes the event public at once.

### List all events

`GET /events?status=waiting&timeZone=Asia/Kolkata&page=1&limit=10`

`status` is `all` (if left out), `published`, `waiting` or `deleted`. If `timeZone` is
left out, the timezone of the logged-in admin is used. `page` and `limit` are the same
as in the public list.

Each event has the fields of the public list and these:

```json
{
  "status": "waiting",
  "creator": { "id": 1, "name": "Portal Admin", "username": "admin" },
  "createdAt": "2027-01-01T11:54:05.411Z",
  "deletedAt": null
}
```

The answer also has the number of events in every status:

```json
{
  "counts": { "all": 6, "published": 2, "waiting": 3, "deleted": 1 },
  "pagination": { "page": 1, "limit": 10, "total": 3, "totalPages": 1 }
}
```

### Delete temporarily

`DELETE /events/6` hides the event and keeps its data and photos.

```json
{ "success": true, "message": "Event deleted. An admin can restore it." }
```

### Restore

`POST /events/6/restore`

```json
{ "success": true, "message": "Event restored" }
```

If the event is not deleted, the answer is `409` with the code `EVENT_NOT_DELETED`.

### Delete permanently

`DELETE /events/6/permanent` removes the event, its photo records and its photo files.
It cannot be undone. It works for active and for temporarily deleted events.

```json
{ "success": true, "message": "Event and its photos permanently deleted" }
```

## Categories

### List categories

`GET /categories`

```json
{
  "success": true,
  "data": [
    {
      "id": 1,
      "name": "Entertainment",
      "parentId": null,
      "children": [
        { "id": 5, "name": "Dance", "parentId": 1, "children": [] },
        {
          "id": 2,
          "name": "Music",
          "parentId": 1,
          "children": [{ "id": 4, "name": "DJ Night", "parentId": 2, "children": [] }]
        }
      ]
    }
  ]
}
```

### Add a category

`POST /categories`

```json
{ "name": "Theatre", "parentId": 1 }
```

The name has 2 to 100 characters. Leave out `parentId` for a top-level category.

Answer `201`:

```json
{ "success": true, "data": { "id": 9, "name": "Theatre", "parentId": 1 } }
```

If the name is already used inside the same parent, the answer is `409` with the code
`CATEGORY_EXISTS`.

## Health

`GET /health` answers `200` if the server and the database work, and `503` if the
database does not answer.

```json
{ "success": true, "data": { "status": "ok", "time": "2027-01-01T11:54:05.411Z" } }
```
