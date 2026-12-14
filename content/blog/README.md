# KavPop! blog posts

One Markdown file per post, per language. Build with `node scripts/build-blog.mjs`
(add `--drafts` to preview drafts locally; never deploy a drafts build).

```
---
title: The post title (under 65 characters)
description: One or two sentences for Google (120-160 characters)
slug: lowercase-english-words-with-dashes
lang: he            # he, en, yi or fr
date: 2026-12-14
pair: shared-id     # the same value on the Hebrew and English versions of one post
keywords: comma, separated, phrases
draft: true         # remove (or set false) once approved
---
Markdown body: ## and ### headings, paragraphs, - lists, 1. lists, > quotes,
**bold**, *italic*, [links](https://...) or [links](/plans). No HTML, no images.
```
