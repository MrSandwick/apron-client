# Ahjoomah's Apron: website

The web front end for Ahjoomah's Apron, a Korean kitchen in Chicago's Chinatown. Guests can learn about the restaurant, browse the menu in English and Korean, build a cart, look at catering and reserve a table.

Built with Angular 21 (with server-side rendering), Tailwind CSS, GSAP and Three.js. The menu and reservations come from a Django API kept in a separate private repository.

![Scrolling through the home page](.github/media/demo.webp)

<table width="100%">
  <tr>
    <td width="50%" align="center"><img src=".github/media/menu.png" width="100%" alt="Menu page"><br><b>Menu</b></td>
    <td width="50%" align="center"><img src=".github/media/reservations.png" width="100%" alt="Reservations page"><br><b>Reservations</b></td>
  </tr>
  <tr>
    <td width="50%" align="center"><img src=".github/media/home.png" width="100%" alt="Home page"><br><b>Home</b></td>
    <td width="50%" align="center"><img src=".github/media/catering.png" width="100%" alt="Catering page"><br><b>Catering</b></td>
  </tr>
</table>

<sub>Captured from a local development build. The reservation times are mock data.</sub>

## What's inside

| Page | What a guest can do |
|---|---|
| Home | Meet the restaurant and find out how to visit |
| Menu | Browse dishes and choose their options |
| Cart | Review an order. Delivery goes through Uber Eats; online checkout is not built yet |
| Catering | See the catering offer and send an inquiry by email |
| Reservations | Pick a time, hold a table, confirm or cancel |

## Run it locally

You need Node.js 22.

```bash
npm ci
npm start
```

Open http://localhost:4200/.

The API is optional for development:

- **Menu:** without the API, the page shows a bundled sample menu with a notice.
- **Reservations:** in development a built-in mock answers, so the booking flow works on its own. To use the real API, run `localStorage.setItem('apron-mock-reservations', 'off')` in the browser console.

With the API running on `127.0.0.1:8000`, `npm start` forwards `/api` and `/media` to it (`proxy.conf.json`).

## Test and build

```bash
npx ng test --watch=false
npm run build
npm run serve:ssr:client
```

## Deploying

- `/menu` is rendered on the server for each request, so menu edits appear without a rebuild.
- Put a reverse proxy in front that sends `/api`, `/media` and `/admin` to Django and everything else to the Angular server.
- Set `NG_ALLOWED_HOSTS` to the site's domain or domains, comma separated. Other hosts fall back to client-side rendering.
- The Angular server must be able to reach the API. Leave `API_INTERNAL_URL` unset to go through the public address, or set it to the API's internal address.

## License

Proprietary, all rights reserved. Made to order for Ahjoomah's Apron; no one else may use, copy or modify it without written permission. Third-party material keeps its own license. See [LICENSE](LICENSE).
