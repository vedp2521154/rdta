"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type MouseEvent } from "react";
import { ThemeSelector } from "@/components/theme/theme-selector";
import { AssociationLogo } from "@/components/ui/association-logo";
import { DESKTOP_NAV_QUERY, isActivitySection, isNavigationSection } from "@/lib/navigation";

const primaryLinks = [
  { href: "/", label: "Home" },
  { href: "/about", label: "About" },
  { href: "/clubs", label: "Find a club" },
  { href: "/achievements", label: "Achievements" },
  { href: "/gallery", label: "Gallery" },
  { href: "/contact", label: "Contact" },
] as const;

const activityLinks = [
  { href: "/events", label: "Events" },
  { href: "/notices", label: "Notices" },
] as const;

function current(pathname: string, href: string) {
  return pathname === href ? "page" : undefined;
}

export function SiteHeader({ associationName = "Ranchi District Taekwondo Association", logoSrc }: { associationName?: string; logoSrc?: string | null }) {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const headerRef = useRef<HTMLElement>(null);
  const eventsGroupRef = useRef<HTMLDetailsElement>(null);
  const priorPath = useRef(pathname);

  const closeMenu = useCallback((restoreFocus = false) => {
    setMenuOpen(false);
    if (eventsGroupRef.current) eventsGroupRef.current.open = false;
    if (restoreFocus) triggerRef.current?.focus();
  }, []);

  useEffect(() => {
    if (priorPath.current !== pathname) {
      priorPath.current = pathname;
      closeMenu();
      document.getElementById("main-content")?.focus();
    }
  }, [pathname, closeMenu]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      const group = eventsGroupRef.current;
      if (group?.open) {
        event.preventDefault();
        group.open = false;
        group.querySelector("summary")?.focus();
      } else if (menuOpen) {
        event.preventDefault();
        closeMenu(true);
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [menuOpen, closeMenu]);

  useEffect(() => {
    const desktop = window.matchMedia(DESKTOP_NAV_QUERY);
    const onChange = () => { if (desktop.matches) closeMenu(); };
    desktop.addEventListener("change", onChange);
    return () => desktop.removeEventListener("change", onChange);
  }, [closeMenu]);

  useEffect(() => {
    const closeOutside = (event: PointerEvent) => {
      if (menuOpen && event.target instanceof Node && !headerRef.current?.contains(event.target)) closeMenu();
      const group = eventsGroupRef.current;
      if (group?.open && event.target instanceof Node && !group.contains(event.target)) group.open = false;
    };
    document.addEventListener("pointerdown", closeOutside);
    return () => document.removeEventListener("pointerdown", closeOutside);
  }, [menuOpen, closeMenu]);

  const linkClick = (event: MouseEvent<HTMLAnchorElement>) => {
    closeMenu();
    if (!event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey && event.currentTarget.pathname === pathname) {
      document.getElementById("main-content")?.focus();
    }
  };

  return (
    <header className="site-header public-header" ref={headerRef}>
      <div className="public-header__inner">
        <Link aria-label={`${associationName} home`} className="brand public-brand" href="/" onClick={linkClick}>
          <AssociationLogo src={logoSrc} alt="" />
          <span className="public-brand__text">
            <span className="brand-name">{associationName}</span>
            <span className="public-brand__place">Ranchi, Jharkhand</span>
          </span>
        </Link>

        <button
          aria-controls="primary-navigation"
          aria-expanded={menuOpen}
          aria-label={menuOpen ? "Close navigation menu" : "Open navigation menu"}
          className="menu-toggle"
          data-open={menuOpen}
          onClick={() => menuOpen ? closeMenu() : setMenuOpen(true)}
          ref={triggerRef}
          type="button"
        >
          <span aria-hidden="true" className="menu-toggle__icon">
            <span className="menu-toggle__line" />
            <span className="menu-toggle__line" />
            <span className="menu-toggle__line" />
          </span>
          <span aria-hidden="true" className="menu-toggle__label">{menuOpen ? "Close" : "Menu"}</span>
          <span className="sr-only">{menuOpen ? "Close menu" : "Open menu"}</span>
        </button>

        <nav
          aria-label="Main navigation"
          className="main-navigation public-navigation"
          data-open={menuOpen}
          id="primary-navigation"
        >
          {primaryLinks.slice(0, 3).map((link) => (
            <Link
              aria-current={current(pathname, link.href)}
              data-active={isNavigationSection(pathname, link.href)}
              className="nav-link"
              href={link.href}
              key={link.href}
              onClick={linkClick}
            >
              {link.label}
            </Link>
          ))}
          <details className="nav-group" onBlur={(event) => {
            if (event.relatedTarget instanceof Node && !event.currentTarget.contains(event.relatedTarget)) event.currentTarget.open = false;
          }} ref={eventsGroupRef}>
            <summary data-active={isActivitySection(pathname)} className="nav-link nav-group__summary">
              Events &amp; notices
              <svg aria-hidden="true" className="nav-group__chevron" fill="none" viewBox="0 0 16 16"><path d="m3 6 5 5 5-5" /></svg>
            </summary>
            <ul className="nav-group__menu">
              {activityLinks.map(({ href, label }) => (
                <li key={href}><Link aria-current={current(pathname, href)} data-active={isNavigationSection(pathname, href)} href={href} onClick={linkClick}>{label}</Link></li>
              ))}
            </ul>
          </details>
          {activityLinks.map(({ href, label }) => (
            <Link aria-current={current(pathname, href)} data-active={isNavigationSection(pathname, href)} className="nav-link nav-link--mobile" href={href} key={href} onClick={linkClick}>{label}</Link>
          ))}
          {primaryLinks.slice(3).map((link) => (
            <Link aria-current={current(pathname, link.href)} data-active={isNavigationSection(pathname, link.href)} className="nav-link" href={link.href} key={link.href} onClick={linkClick}>
              {link.label}
            </Link>
          ))}
        </nav>

        <div className="public-header__appearance"><ThemeSelector /></div>
      </div>
    </header>
  );
}
