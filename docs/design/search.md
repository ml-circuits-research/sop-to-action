# Search from Olivaw chat

Type `Search for the Apollo 11 mission`, `Search the web for current aurora forecasts`, or `Search Wikipedia for the Apollo 11 mission`.

```sh
node demo-chat/cli.mjs --spell off --storage memory --once "Search Wikipedia for the Apollo 11 mission"
```

The chat CLI searches English Wikipedia by default. Set `BRAVE_SEARCH_API_KEY` in the CLI environment to use Brave Search for general web queries. “Search Wikipedia for” always uses Wikipedia. The CLI sends the query to the selected provider and shows up to three matching titles, excerpts, and source links. Empty results and provider errors are reported in the reply.

The synthesizer takes an optional `internetSearch` provider. Library and evaluation runs leave it unset. On a planned search turn, the host captures a `search.response` and its `search.result` wires before strategies run. Dispatch presents those captured records. To reuse recorded results in a replay, include the wires with the replay's syntax SOP for the same query.

- [MediaWiki full-text search API](https://www.mediawiki.org/wiki/API:Search)
- [Brave Web Search API](https://api-dashboard.search.brave.com/documentation/services/web-search)
