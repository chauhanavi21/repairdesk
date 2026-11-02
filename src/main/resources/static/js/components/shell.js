import { state } from '../state.js';
import { esc, pretty, initials } from '../format.js';
import { icon } from './icon.js';
import { brand } from './primitives.js';

const WORKSHOP_NAV = [
  ['overview', 'grid', 'Overview'],
  ['jobs', 'tool', 'Work orders'],
  ['board', 'board', 'Repair board'],
  ['customers', 'people', 'Customers'],
  ['parts', 'box', 'Parts inventory'],
  ['invoices', 'receipt', 'Invoices'],
];
const BUSINESS_NAV = [
  ['activity', 'activity', 'Activity log'],
  ['settings', 'settings', 'Shop settings'],
];

const navLink = ([key, glyph, label]) =>
  `<a href="#${key}" class="nav-link" data-page="${key}">${icon(glyph, 17)}<span class="nav-text">${label}</span>${key === 'jobs' ? `<span class="nav-count" id="job-count">${state.data.stats.activeJobs}</span>` : ''}</a>`;

export function sidebar() {
  return `<aside class="sidebar" id="sidebar" aria-label="Main navigation"><a href="#overview" class="sidebar-brand">${brand()}</a><div class="sidebar-scroll"><div class="shop"><div class="shop-symbol">${icon('tool', 16)}</div><div><strong>Circuit House</strong><small>Independent repair studio</small></div></div><div class="nav-label">WORKSHOP</div><nav>${WORKSHOP_NAV.map(navLink).join('')}<div class="nav-gap"></div><div class="nav-label">YOUR BUSINESS</div>${BUSINESS_NAV.map(navLink).join('')}</nav><div class="shop-note">${icon('spark', 18)}<strong>Repair more. Waste less.</strong><p>Every device back in someone's hands is one less in a landfill.</p><a href="#board">Keep the bench moving ${icon('arrow', 12)}</a></div></div><div class="sidebar-bottom"><div class="profile"><div class="avatar">${esc(initials(state.user.name))}</div><a class="profile-copy" href="#settings"><strong>${esc(state.user.name)}</strong><small>${pretty(state.user.role)}</small></a><button data-action="logout" aria-label="Sign out" title="Sign out">${icon('logout', 16)}</button></div></div></aside>`;
}

export function topbar() {
  return `<header class="topbar"><div class="crumbs"><button class="mobile-menu" data-action="menu" aria-label="Toggle navigation" aria-expanded="false" aria-controls="sidebar">${icon('menu', 20)}</button><span>Workshop</span><span class="crumb-arrow">${icon('chevron', 10)}</span><strong id="crumb-page"></strong></div><div class="tools"><label class="searchbox">${icon('search', 14)}<input id="search" type="search" aria-label="Search this view" placeholder="Search this view…"><kbd>/</kbd></label><span class="connection"><i class="green-dot"></i><span id="connection-text">All systems ready</span></span><button class="icon-btn theme-toggle" data-action="theme" aria-label="Change theme" title="Change theme"><span class="icon-moon">${icon('moon', 15)}</span><span class="icon-sun">${icon('sun', 15)}</span></button><button class="icon-btn" data-action="refresh" aria-label="Refresh workspace" title="Refresh workspace">${icon('refresh', 15)}</button></div></header>`;
}

export const shellMarkup = () =>
  `<div class="overlay" data-action="menu"></div>${sidebar()}<div class="shell">${topbar()}${state.demo ? '<div class="demo-banner">DEMO SHOP · Fictional customers and repairs · No real card charges</div>' : ''}<main id="main" class="content" tabindex="-1"></main></div>`;

export function setMenuOpen(open) {
  document.querySelector('.sidebar')?.classList.toggle('open', open);
  document.querySelector('.overlay')?.classList.toggle('open', open);
  document.querySelector('.mobile-menu')?.setAttribute('aria-expanded', String(open));
  document.body.classList.toggle('menu-open', open);
}
export const isMenuOpen = () => !!document.querySelector('.sidebar.open');
