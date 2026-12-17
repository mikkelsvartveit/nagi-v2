import { createFileRoute } from "@tanstack/react-router";
import { Loader2, Search as SearchIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { EmptyStateCard } from "#/components/empty-state-card";
import { Button } from "#/components/ui/button";
import { Input } from "#/components/ui/input";
import { UserListItem } from "#/components/user-list-item";
import { searchUsers } from "#/lib/nagi.functions";
import type { UserSummary } from "#/lib/types";

export const Route = createFileRoute("/_app/search")({
  head: () => ({ meta: [{ title: "Search - Nagi" }] }),
  component: Search,
});

function Search() {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<UserSummary[]>([]);
  const [loading, setLoading] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const debounce = useRef<ReturnType<typeof setTimeout>>(undefined);
  const latest = useRef(0);

  useEffect(() => () => clearTimeout(debounce.current), []);

  async function run(value: string) {
    clearTimeout(debounce.current);
    const q = value.trim();
    if (!q) {
      setResults([]);
      setHasSearched(false);
      return;
    }
    const request = ++latest.current;
    setLoading(true);
    setHasSearched(true);
    try {
      const users = await searchUsers({ data: { query: q } });
      if (request === latest.current) setResults(users);
    } catch (error) {
      console.error("Search failed:", error);
      if (request === latest.current) setResults([]);
    } finally {
      if (request === latest.current) setLoading(false);
    }
  }

  return (
    <div className="pt-6">
      <h1 className="mb-6 text-xl font-semibold">Search Users</h1>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void run(query);
        }}
        className="mb-6 flex gap-2"
      >
        <Input
          type="search"
          placeholder="Search by username or name..."
          value={query}
          onChange={(e) => {
            const value = e.target.value;
            setQuery(value);
            clearTimeout(debounce.current);
            debounce.current = setTimeout(() => void run(value), 300);
          }}
          className="flex-1"
        />
        <Button type="submit" disabled={loading}>
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Search"}
        </Button>
      </form>

      {hasSearched && results.length === 0 && !loading ? (
        <EmptyStateCard
          title="No users found"
          description="Try searching with a different term"
          icon={<SearchIcon />}
        />
      ) : results.length > 0 ? (
        <div className="space-y-2">
          {results.map((user) => (
            <UserListItem
              key={user.id}
              user={user}
              avatarClassName="h-11 w-11"
              className="bg-card hover:bg-accent rounded-xl border p-4 transition-colors"
              trailing={
                user.isPublic && (
                  <span className="bg-muted text-muted-foreground rounded-full px-2 py-0.5 text-xs">
                    Public
                  </span>
                )
              }
            />
          ))}
        </div>
      ) : (
        !hasSearched && (
          <p className="text-muted-foreground text-center text-sm">
            Start typing to search for users
          </p>
        )
      )}
    </div>
  );
}
