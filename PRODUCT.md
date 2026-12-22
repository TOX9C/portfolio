# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

Static HTML, CSS and vanilla JS served from GitHub Pages at tox9c.github.io/portfolio. The film on the home page is written in `src/` with three.js and bundled by esbuild into `assets/js/`, which is committed, so the deploy itself still has no build step. Visitors without WebGL 2, or who save data, get a plain page that does not download the film. With reduced motion the film waits as a still picture and offers the plain page.

## Users

- Recruiters and hiring engineers evaluating Abdurrahman (tox9c) for internships and junior roles across AI, full-stack and security. They skim in seconds, then open repos to check claims.
- Prospective freelance clients who want something built and need to see that he ships finished, working software.

## Product Purpose

A personal portfolio that gets him hired or commissioned. Success means a visitor leaves knowing what he builds (systems: a native screen-sharing app, an LLM router, a multi-agent IDE), believes the claims because each one is checkable, and has a direct way to reach him.

## Positioning

A fourth-year cybersecurity student who ships systems-grade software and publishes only numbers he can reproduce, including the ones he corrected downward (the football model's 58.77% became an honest 52.8%).

## Operating Context

Visitors arrive from a CV link, GitHub profile, X or a direct message. Many open it on a phone first. Engineers will click through to GitHub, CI runs and live deploys.

## Capabilities and Constraints

- Nine projects. Featured: Macaw, Switchyard, Athenas Core. Archive: E-Commerce, Social, CashPilot, PriceHawk, OsSecurity, Football Predictor.
- Macaw and Switchyard repos are private: show "private repo, demo on request", never a source link.
- Keep: homelab (Jellyfin, Pi-hole, Tailscale), résumé page, live Baghdad clock.
- Dropped: live GitHub commit counts, Spotify, interactive terminal, 3D atlas (the voxel map; the film replaced it).

## Brand Commitments

- Name: Abdurrahman, handle tox9c (GitHub TOX9C).
- Tagline in use: "Builds systems that think."
- Links: github.com/TOX9C, linkedin.com/in/tox9c, x.com/tox9c, discord.com/users/tox9c_, abdulrahmansafah@gmail.com.
- Status: open to internships and junior roles.

## Evidence on Hand

- Verified facts per project: CONTENT.md and data.js on branch origin/design/voxel-diorama (source of truth for the seven older projects).
- Macaw facts: /Users/apollo/Documents/macaw/README.md. Switchyard facts: /Users/apollo/Documents/switchyard/README.md.
- Screenshots: assets/projects/ (12 shots from main, plus macaw-banner.png and switchyard-banner.png).
- Credentials: 3rd-year B.Eng Cybersecurity & Cloud Computing, Northern Technical University (Iraq); part-time IT at TAQA; University President Award 2025 (Prof. Dr. Aliaa Abbas Ali Al-Attar, NTU President).
- Absent, never fabricate: stars, user counts, testimonials, client logos.

## Product Principles

1. Every number on the page is reproducible from a repo or a live link.
2. Systems work leads; older web apps support it.
3. Credit collaborators where they exist (OsSecurity is a team build).
4. A visitor can reach him in one action from anywhere on the page.

## Accessibility & Inclusion

WCAG AA contrast, keyboard reachable, reduced-motion respected, readable at 320px wide.
