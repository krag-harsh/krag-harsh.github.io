---
layout: page
permalink: /publications/
title: Publications
description: My publications, listed in reverse chronological order.
nav: true
nav_order: 2
---

<!-- _pages/publications.md -->

<!-- Bibsearch Feature -->

{% include bib_search.liquid %}

<div class="publications">

{% bibliography %}

</div>

<script defer src="{{ '/assets/previews/previews.js' | relative_url }}?v={{ site.time | date: '%s' }}"></script>
