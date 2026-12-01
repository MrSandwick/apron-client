import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { BrandEmblem } from '../../shared/brand/brand-emblem';

// App footer shell: brand, socials and emblem, quick links, contact, and newsletter signup.
@Component({
  selector: 'app-footer',
  imports: [RouterLink, BrandEmblem],
  templateUrl: './footer.html',
})
export class Footer {
  // Copyright year, kept current automatically.
  readonly year = new Date().getFullYear();

  // Site-section links shown under "Quick Links"; Order leads to the menu, where ordering starts.
  readonly quickLinks = [
    { label: 'Home', link: '/home' },
    { label: 'Menu', link: '/menu' },
    { label: 'Catering', link: '/catering' },
    { label: 'Reservations', link: '/reservations' },
    { label: 'Order', link: '/menu' },
  ];

  // Opens the restaurant's address in Google Maps
  readonly mapUrl =
    'https://www.google.com/maps/search/?api=1&query=218+W+Cermak+Rd+Chicago+IL+60616';

  // Placeholder until the newsletter backend is wired.
  onSubmit(event: Event): void {
    event.preventDefault();
  }
}
