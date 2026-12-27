import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import {
  Archive,
  ArchiveRestore,
  CheckCircle2,
  ExternalLink,
  MapPin,
  MessageSquare,
  Search,
  Send,
  Star,
} from "lucide-react";
import { useState } from "react";
import { Link, useSearchParams } from "react-router";
import { Badge, statusTone } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Drawer } from "@/components/ui/drawer";
import { Input, Notice, Select } from "@/components/ui/form";
import { ProgressBar } from "@/components/ui/kpi-card";
import { PageHeader } from "@/components/ui/page-header";
import { Pagination } from "@/components/ui/pagination";
import { EmptyState, ErrorState, PageLoader } from "@/components/ui/states";
import { Table, Td, Th, Tr } from "@/components/ui/table";
import { Tabs } from "@/components/ui/tabs";
import { useToast } from "@/components/ui/toast";
import { can } from "@/lib/access";
import { ApiError } from "@/lib/api";
import { useUser } from "@/lib/auth";
import { siteLinks } from "@/lib/config";
import { adminApi } from "@/lib/endpoints";
import { formatDateTime, timeAgo } from "@/lib/format";
import {
  answer,
  leadStatusLabels,
  quoteStatusLabels,
  stageLabels,
  stageTones,
} from "@/lib/labels";
import type {
  AdminEnquiry,
  AdminQuote,
  AdminQuoteMatch,
  LeadSource,
  LeadStage,
  LeadStatus,
  QuoteCandidate,
  QuoteStatus,
} from "@/lib/types";
import { useDebounced } from "@/lib/use-debounced";
import { cn } from "@/lib/utils";

const leadSourceLabels: Record<LeadSource, string> = {
  area: "Matched by area",
  customer: "Chosen by the customer",
  team: "Added by the team",
};

type Tab = "quotes" | "enquiries";
type Chip = "all" | "held" | LeadStage | "archived";
const CHIPS: Chip[] = ["all", "held", "open", "awaiting", "closed", "archived"];

const chipLabels: Record<Chip, string> = {
  all: "All",
  held: "Waiting for you",
  open: stageLabels.open,
  awaiting: stageLabels.awaiting,
  closed: stageLabels.closed,
  archived: "Archived",
};

/** Requests still waiting for the team (nothing sent to installers yet). */
const WAITING_STATUSES: QuoteStatus[] = [
  "new",
  "unmatched",
  "pending_location",
];

/**
 * Archive or restore a quote request. Archiving only tidies this back-office list and its
 * counts: installers, homeowners and emails are not affected, and nothing is deleted.
 */
function useQuoteArchive() {
  const toast = useToast();
  const queryClient = useQueryClient();
  const mutation = useMutation({
    mutationFn: ({ quote, archive }: { quote: QuoteRef; archive: boolean }) =>
      archive
        ? adminApi.archiveQuote(quote.id)
        : adminApi.restoreQuote(quote.id),
    onSuccess: (_saved, { quote, archive }) => {
      toast.success(
        archive
          ? `Request ${quote.reference} archived. Find it under Archived.`
          : `Request ${quote.reference} restored.`,
      );
      void queryClient.invalidateQueries({ queryKey: ["admin"] });
    },
    onError: (error) =>
      toast.error(
        error instanceof ApiError
          ? error.message
          : "Couldn't update the request.",
      ),
  });
  return {
    pending: (id: string) =>
      mutation.isPending && mutation.variables?.quote.id === id,
    archive(quote: QuoteRef) {
      const waiting = WAITING_STATUSES.includes(quote.status);
      const ok = window.confirm(
        `Archive request ${quote.reference} from ${quote.first_name}?\n\n${
          waiting
            ? 'It has not been sent to any installer yet, so it will stop showing under "Waiting for you". '
            : ""
        }It is hidden from the list and the counts but kept, and installers are not affected. You can restore it from Archived.`,
      );
      if (ok) mutation.mutate({ quote, archive: true });
    },
    restore: (quote: QuoteRef) => mutation.mutate({ quote, archive: false }),
  };
}

type QuoteRef = Pick<AdminQuote, "id" | "reference" | "first_name" | "status">;

export default function AdminLeadsPage() {
  const [params, setParams] = useSearchParams();
  const tab: Tab = params.get("tab") === "enquiries" ? "enquiries" : "quotes";
  return (
    <>
      <PageHeader
        title="Leads & Quotes"
        description="Every quote request, who it went to and how far it has got. Send held requests to the installers you choose."
      />
      <Tabs
        label="Show"
        value={tab}
        onChange={(value) =>
          setParams(value === "quotes" ? {} : { tab: value })
        }
        tabs={[
          { value: "quotes", label: "Quote requests" },
          { value: "enquiries", label: "Profile enquiries" },
        ]}
      />
      {tab === "quotes" ? <QuoteRequests /> : <Enquiries />}
    </>
  );
}

function QuoteRequests() {
  const [params, setParams] = useSearchParams();
  const requested = params.get("stage") as Chip | null;
  const chip: Chip = requested && CHIPS.includes(requested) ? requested : "all";
  const statusParam = params.get("status") as QuoteStatus | null;
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<QuoteStatus | "">(
    statusParam && statusParam in quoteStatusLabels ? statusParam : "",
  );
  const openId = params.get("open");
  const q = useDebounced(search);

  const archivedView = chip === "archived";
  const filters = {
    q,
    status: chip === "held" || archivedView ? ("" as const) : status,
    stage:
      chip === "all" || chip === "held" || archivedView ? ("" as const) : chip,
    waiting: chip === "held",
    archived: archivedView,
  };
  const archiving = useQuoteArchive();
  const query = useQuery({
    queryKey: ["admin", "quotes", { page, ...filters }],
    queryFn: () => adminApi.quotes(page, filters),
    placeholderData: keepPreviousData,
  });
  const stages = useQuery({
    queryKey: ["admin", "quote-stages"],
    queryFn: adminApi.quoteStages,
  });

  function setChip(next: Chip) {
    const copy = new URLSearchParams(params);
    if (next === "all") copy.delete("stage");
    else copy.set("stage", next);
    copy.delete("status");
    setParams(copy);
    setPage(1);
  }

  function setOpen(id: string | null) {
    const copy = new URLSearchParams(params);
    if (id) copy.set("open", id);
    else copy.delete("open");
    setParams(copy, { replace: true });
  }

  return (
    <>
      <div
        role="tablist"
        aria-label="Stage"
        className="mb-4 flex flex-wrap gap-2"
      >
        {CHIPS.map((value) => {
          const count = stages.data?.[value];
          const active = value === chip;
          return (
            <button
              key={value}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setChip(value)}
              className={cn(
                "inline-flex cursor-pointer items-center gap-2 rounded-full border px-3.5 py-1.5 text-[13px] font-medium transition-colors",
                active
                  ? "border-ink bg-ink text-white"
                  : "border-line bg-white text-ink hover:border-ink/30",
                value === "held" && !active && count
                  ? "border-amber-300 bg-amber-50"
                  : "",
              )}
            >
              {chipLabels[value]}
              {count !== undefined ? (
                <span
                  className={cn(
                    "rounded-full px-1.5 text-xs",
                    active ? "bg-white/20" : "bg-ink/5",
                  )}
                >
                  {count}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>
      <Card>
        <div className="flex flex-wrap gap-3 border-b border-line p-4">
          <div className="relative min-w-56 flex-1">
            <Search
              aria-hidden
              className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-subtle"
            />
            <label htmlFor="quote-search" className="sr-only">
              Search quote requests
            </label>
            <Input
              id="quote-search"
              type="search"
              placeholder="Reference, postcode, area, name or email"
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
              }}
              className="pl-9"
            />
          </div>
          {chip !== "held" && !archivedView ? (
            <>
              <label htmlFor="quote-status" className="sr-only">
                Matching
              </label>
              <Select
                id="quote-status"
                value={status}
                onChange={(event) => {
                  setStatus(event.target.value as QuoteStatus | "");
                  setPage(1);
                }}
                className="w-auto"
              >
                <option value="">Any matching</option>
                {(Object.keys(quoteStatusLabels) as QuoteStatus[]).map(
                  (key) => (
                    <option key={key} value={key}>
                      {quoteStatusLabels[key]}
                    </option>
                  ),
                )}
              </Select>
            </>
          ) : null}
        </div>
        {archivedView ? (
          <Notice tone="info" className="m-4">
            Archived requests are hidden from the other lists and the counts,
            and kept for your records. Use Restore to bring one back.
          </Notice>
        ) : null}
        {chip === "held" ? (
          <Notice tone="warning" className="m-4">
            These requests are waiting for you: automatic matching is off
            (Settings), or no installer covered the address. Open one and choose
            its installers.
          </Notice>
        ) : null}
        {query.isPending ? (
          <PageLoader />
        ) : query.isError ? (
          <ErrorState
            error={query.error}
            onRetry={() => void query.refetch()}
          />
        ) : query.data.items.length === 0 ? (
          <EmptyState
            title={
              archivedView ? "No archived requests" : "No quote requests found"
            }
          />
        ) : (
          <Table>
            <thead>
              <tr>
                <Th>Homeowner</Th>
                <Th>Job</Th>
                <Th>Responses</Th>
                <Th>Stage</Th>
                <Th>Received</Th>
                <Th className="w-px">
                  <span className="sr-only">Actions</span>
                </Th>
              </tr>
            </thead>
            <tbody>
              {query.data.items.map((quote) => (
                <Tr key={quote.id}>
                  <Td>
                    <button
                      type="button"
                      className="cursor-pointer text-left font-semibold text-ink hover:text-primary"
                      onClick={() => setOpen(quote.id)}
                    >
                      {quote.first_name}
                    </button>
                    <p className="text-xs text-subtle">{quote.reference}</p>
                  </Td>
                  <Td>
                    <p className="text-ink">
                      {answer(quote.installation_type)}
                    </p>
                    <p className="text-xs text-subtle">
                      {quote.postcode}
                      {quote.district ? ` · ${quote.district}` : ""}
                    </p>
                  </Td>
                  <Td>
                    {quote.status === "matched" ? (
                      <ProgressBar
                        value={quote.installers_responded}
                        max={quote.max_installers}
                        label="responded"
                      />
                    ) : (
                      <Badge tone={statusTone[quote.status]}>
                        {quote.status === "new"
                          ? "Waiting for you"
                          : quoteStatusLabels[quote.status]}
                      </Badge>
                    )}
                  </Td>
                  <Td>
                    <Badge tone={stageTones[quote.stage]}>
                      {stageLabels[quote.stage]}
                    </Badge>
                  </Td>
                  <Td className="whitespace-nowrap">
                    {timeAgo(quote.created_at)}
                  </Td>
                  <Td className="text-right whitespace-nowrap">
                    {archivedView ? (
                      <Button
                        size="sm"
                        variant="ghost"
                        aria-label={`Restore request ${quote.reference}`}
                        icon={
                          <ArchiveRestore aria-hidden className="size-3.5" />
                        }
                        loading={archiving.pending(quote.id)}
                        onClick={() => archiving.restore(quote)}
                      >
                        Restore
                      </Button>
                    ) : (
                      <Button
                        size="sm"
                        variant="ghost"
                        aria-label={`Archive request ${quote.reference}`}
                        icon={<Archive aria-hidden className="size-3.5" />}
                        loading={archiving.pending(quote.id)}
                        onClick={() => archiving.archive(quote)}
                      >
                        Archive
                      </Button>
                    )}
                  </Td>
                </Tr>
              ))}
            </tbody>
          </Table>
        )}
        {query.data ? (
          <Pagination
            page={page}
            pages={query.data.pages}
            total={query.data.total}
            onChange={setPage}
            noun="requests"
          />
        ) : null}
      </Card>
      <QuoteDrawer id={openId} onClose={() => setOpen(null)} />
    </>
  );
}

function QuoteDrawer({
  id,
  onClose,
}: {
  id: string | null;
  onClose: () => void;
}) {
  const user = useUser();
  const quote = useQuery({
    queryKey: ["admin", "quote", id],
    queryFn: () => adminApi.quote(id ?? ""),
    enabled: !!id,
  });
  const matches = useQuery({
    queryKey: ["admin", "quote-matches", id],
    queryFn: () => adminApi.quoteMatches(id ?? ""),
    enabled: !!id,
  });
  const archiving = useQuoteArchive();
  const data = quote.data;
  const rows: [string, string][] = data
    ? [
        [
          "Postcode",
          `${data.postcode}${data.district ? ` (${data.district})` : ""}`,
        ],
        ["Installation", answer(data.installation_type)],
        ["Charger location", answer(data.charger_location, "ChargerLocation")],
        ["Existing charger", answer(data.existing_charger)],
        ["Charger choice", answer(data.charger_followup)],
        ["Fuse box", answer(data.fuse_box_distance)],
        [
          "Vehicle",
          data.vehicle ?? (data.vehicle_undecided ? "Not chosen yet" : "—"),
        ],
        ["Timing", answer(data.timing)],
        ["Name", data.first_name],
        ["Email", data.email],
        ["Phone", data.phone ?? "Not given"],
      ]
    : [];

  return (
    <Drawer
      open={!!id}
      onClose={onClose}
      wide
      title={data ? `Quote request ${data.reference}` : "Quote request"}
      description={data ? `Received ${formatDateTime(data.created_at)}` : ""}
    >
      {quote.isPending ? (
        <PageLoader />
      ) : quote.isError ? (
        <ErrorState error={quote.error} />
      ) : data ? (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center gap-3">
            {data.archived_at ? <Badge tone="amber">Archived</Badge> : null}
            <Badge tone={stageTones[data.stage]}>
              {stageLabels[data.stage]}
            </Badge>
            {data.status === "matched" ? (
              <ProgressBar
                value={data.installers_responded}
                max={data.max_installers}
                label="installers have responded"
                className="min-w-60"
              />
            ) : (
              <Badge tone={statusTone[data.status]}>
                {data.status === "new"
                  ? "Waiting for you to choose installers"
                  : quoteStatusLabels[data.status]}
              </Badge>
            )}
            {data.archived_at ? (
              <Button
                size="sm"
                variant="outline"
                className="ml-auto"
                icon={<ArchiveRestore aria-hidden className="size-3.5" />}
                loading={archiving.pending(data.id)}
                onClick={() => archiving.restore(data)}
              >
                Restore
              </Button>
            ) : (
              <Button
                size="sm"
                variant="outline"
                className="ml-auto"
                icon={<Archive aria-hidden className="size-3.5" />}
                loading={archiving.pending(data.id)}
                onClick={() => archiving.archive(data)}
              >
                Archive
              </Button>
            )}
          </div>
          <dl className="grid grid-cols-[150px_1fr] gap-x-4 gap-y-2 text-sm">
            {rows.map(([label, value]) => (
              <div key={label} className="contents">
                <dt className="text-subtle">{label}</dt>
                <dd className="text-ink">{value}</dd>
              </div>
            ))}
          </dl>
          {data.notes ? (
            <p className="rounded-lg bg-surface p-3 text-sm whitespace-pre-line text-ink">
              {data.notes}
            </p>
          ) : null}

          <SentTo
            requestStatus={data.status}
            matches={matches.data}
            loading={matches.isPending}
            message={can(user, "messages")}
            customer={data.first_name}
          />

          {data.stage === "closed" ? null : <AssignInstallers quote={data} />}
        </div>
      ) : null}
    </Drawer>
  );
}

const SENT_TO_SEARCH_FROM = 8;

/**
 * Every installer a request went to, with where each one has got to. Requests go to all
 * eligible installers in range, so the list can be long: it shows a count and a tally by
 * status, scrolls inside its own box and, once it is long, can be searched by name.
 */
function SentTo({
  requestStatus,
  matches,
  loading,
  message,
  customer,
}: {
  requestStatus: QuoteStatus;
  matches: AdminQuoteMatch[] | undefined;
  loading: boolean;
  message: boolean;
  customer: string;
}) {
  const [search, setSearch] = useState("");
  const all = matches ?? [];
  const term = search.trim().toLowerCase();
  const shown = term
    ? all.filter((match) => match.installer_name.toLowerCase().includes(term))
    : all;
  const tally = (Object.keys(leadStatusLabels) as LeadStatus[])
    .map((status) => ({
      status,
      count: all.filter((match) => match.status === status).length,
    }))
    .filter((item) => item.count > 0);

  return (
    <section>
      <div className="mb-2 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <h3 className="text-[13px] font-semibold text-ink">
          Sent to
          {all.length > 0 ? (
            <span className="ml-1.5 font-normal text-subtle">
              {all.length} installer{all.length === 1 ? "" : "s"}
            </span>
          ) : null}
        </h3>
        {tally.length > 0 ? (
          <p className="flex flex-wrap gap-x-3 text-xs text-subtle">
            {tally.map((item) => (
              <span key={item.status}>
                {item.count} {leadStatusLabels[item.status].toLowerCase()}
              </span>
            ))}
          </p>
        ) : null}
      </div>
      {loading ? (
        <PageLoader />
      ) : all.length > 0 ? (
        <>
          {all.length > SENT_TO_SEARCH_FROM ? (
            <Input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search these installers by name"
              aria-label="Search installers this request was sent to"
              className="mb-2"
            />
          ) : null}
          <ul className="max-h-96 divide-y divide-line overflow-y-auto rounded-xl border border-line">
            {shown.map((match) => (
              <li
                key={match.id}
                className="flex items-center justify-between gap-3 px-4 py-3 text-sm"
              >
                <a
                  href={siteLinks.installer(match.installer_slug)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex min-w-0 items-center gap-1.5 font-medium text-ink hover:text-primary"
                >
                  <span className="truncate">{match.installer_name}</span>
                  <ExternalLink aria-hidden className="size-3.5 shrink-0" />
                </a>
                <div className="flex shrink-0 items-center gap-2">
                  {match.source ? (
                    <span
                      className="hidden text-xs text-subtle sm:inline"
                      title="How this installer got the request"
                    >
                      {leadSourceLabels[match.source]}
                    </span>
                  ) : null}
                  {match.free_access ? (
                    <Badge tone="blue">
                      {match.claimed ? "Free of charge" : "Not claimed yet"}
                    </Badge>
                  ) : null}
                  <Badge tone={statusTone[match.status]}>
                    {leadStatusLabels[match.status]}
                  </Badge>
                  {message ? (
                    <Link
                      to={`/messages?installer=${match.installer_id}&q=${encodeURIComponent(customer)}`}
                      className="text-primary hover:text-primary-dark"
                      aria-label={`Messages with ${match.installer_name}`}
                      title="Messages"
                    >
                      <MessageSquare aria-hidden className="size-4" />
                    </Link>
                  ) : null}
                </div>
              </li>
            ))}
            {shown.length === 0 ? (
              <li className="px-4 py-3 text-sm">
                No installer matches "{search.trim()}".
              </li>
            ) : null}
          </ul>
        </>
      ) : (
        <p className="text-sm">
          {requestStatus === "new"
            ? "Not sent to anyone yet."
            : requestStatus === "pending_location"
              ? "Waiting for the postcode lookup, which is unavailable. It is retried about every minute, and the installers are matched and emailed as soon as it answers. The homeowner sees nothing unusual. You can also choose installers yourself below."
              : "No installer covered this postcode, so the team was alerted."}
        </p>
      )}
    </section>
  );
}

/** Choose installers for a held or unmatched request, or add one more. */
function AssignInstallers({ quote }: { quote: AdminQuote }) {
  const toast = useToast();
  const queryClient = useQueryClient();
  const user = useUser();
  const [chosen, setChosen] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const term = useDebounced(search.trim(), 300);
  const candidates = useQuery({
    queryKey: ["admin", "quote-candidates", quote.id, term],
    queryFn: () => adminApi.quoteCandidates(quote.id, term),
    placeholderData: keepPreviousData,
  });
  // Installers still waiting for approval cannot be sent a request: say how many there
  // are, so a short list is never a mystery.
  const canReview = can(user, "installers");
  const waiting = useQuery({
    queryKey: ["admin", "installers", "pending-count"],
    queryFn: () => adminApi.installers(1, { status: "pending" }),
    enabled: canReview,
    staleTime: 60_000,
  });
  const assign = useMutation({
    mutationFn: () => adminApi.assignQuote(quote.id, chosen),
    onSuccess: () => {
      toast.success(
        `Request sent to ${chosen.length} installer${chosen.length === 1 ? "" : "s"}. ${quote.first_name} has been emailed.`,
      );
      setChosen([]);
      setError(null);
      void queryClient.invalidateQueries({ queryKey: ["admin"] });
    },
    onError: (caught) =>
      setError(
        caught instanceof ApiError
          ? (Object.values(caught.fields ?? {})[0] ?? caught.message)
          : "Couldn't send the request.",
      ),
  });

  const toggle = (id: string) =>
    setChosen((current) =>
      current.includes(id)
        ? current.filter((item) => item !== id)
        : [...current, id],
    );

  const all = candidates.data ?? [];
  const members = all.filter((candidate) => candidate.claimed);
  const unclaimed = all.filter((candidate) => !candidate.claimed);
  const freeChosen = all.filter(
    (candidate) =>
      chosen.includes(candidate.id) &&
      (!candidate.claimed || candidate.free_access),
  ).length;
  const pending = waiting.data?.total ?? 0;

  return (
    <section className="rounded-xl border border-line">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-3">
        <div className="min-w-0 flex-1">
          <h3 className="text-[13px] font-semibold text-ink">
            {quote.status === "matched"
              ? "Send to more installers"
              : "Choose installers"}
          </h3>
          <p className="text-xs text-subtle">
            {quote.status === "pending_location"
              ? "The postcode lookup is unavailable, so installers are listed A to Z without distances: check the postcode in the request. "
              : "Installers who cover the address come first. "}
            They get a new-lead email. Free installers and listings that haven't
            claimed their profile can be sent it too, free of charge: they open
            and answer it without upgrading.
          </p>
        </div>
        <Button
          size="sm"
          disabled={chosen.length === 0}
          loading={assign.isPending}
          onClick={() => assign.mutate()}
          icon={<Send aria-hidden className="size-4" />}
        >
          Send to {chosen.length || ""} installer
          {chosen.length === 1 ? "" : "s"}
        </Button>
      </header>
      <div className="border-b border-line px-4 py-3">
        <Input
          type="search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search by business name, town, postcode or email"
          aria-label="Search installers and listings"
        />
        {freeChosen > 0 ? (
          <p className="mt-2 text-xs text-subtle">
            {freeChosen} of the {chosen.length} chosen will receive this request
            free of charge. A business that hasn't claimed its profile gets a
            link to claim it and accept the Terms &amp; Privacy Policy first.
            The customer agreed to share their request with installers when they
            sent it.
          </p>
        ) : null}
      </div>
      {error ? (
        <Notice tone="error" className="m-3">
          {error}
        </Notice>
      ) : null}
      {candidates.isPending ? (
        <PageLoader />
      ) : candidates.isError ? (
        <ErrorState error={candidates.error} />
      ) : all.length === 0 ? (
        <p className="px-4 py-6 text-center text-sm">
          {term
            ? `No approved installer or listing matches "${term}".`
            : "No approved installers or listings with an email address yet."}
        </p>
      ) : (
        <ul className="max-h-[420px] divide-y divide-line overflow-y-auto">
          {members.length > 0 ? (
            <CandidateGroup
              title="On PickASparky"
              note="Approved installers with an account."
              show={unclaimed.length > 0}
            />
          ) : null}
          {members.map((candidate) => (
            <CandidateRow
              key={candidate.id}
              candidate={candidate}
              checked={chosen.includes(candidate.id)}
              onToggle={toggle}
            />
          ))}
          {unclaimed.length > 0 ? (
            <CandidateGroup
              title="Listings not claimed yet"
              note="Each gets a link to claim its profile, then opens this request free of charge."
              show
            />
          ) : null}
          {unclaimed.map((candidate) => (
            <CandidateRow
              key={candidate.id}
              candidate={candidate}
              checked={chosen.includes(candidate.id)}
              onToggle={toggle}
            />
          ))}
        </ul>
      )}
      {canReview && pending > 0 ? (
        <p className="border-t border-line px-4 py-3 text-xs text-subtle">
          {pending} installer{pending === 1 ? " is" : "s are"} waiting for
          approval and can't be sent requests yet.{" "}
          <Link
            to="/installers?status=pending"
            className="font-semibold text-primary hover:text-primary-dark"
          >
            Review {pending === 1 ? "it" : "them"}
          </Link>
        </p>
      ) : null}
    </section>
  );
}

function CandidateGroup({
  title,
  note,
  show,
}: {
  title: string;
  note: string;
  show: boolean;
}) {
  if (!show) return null;
  return (
    <li className="bg-surface px-4 py-2">
      <p className="text-xs font-semibold text-ink">{title}</p>
      <p className="text-xs text-subtle">{note}</p>
    </li>
  );
}

function CandidateRow({
  candidate,
  checked,
  onToggle,
}: {
  candidate: QuoteCandidate;
  checked: boolean;
  onToggle: (id: string) => void;
}) {
  return (
    <li>
      <label
        className={cn(
          "flex items-center gap-3 px-4 py-3",
          candidate.already_matched
            ? "cursor-default opacity-60"
            : "cursor-pointer hover:bg-surface",
        )}
      >
        <input
          type="checkbox"
          className="size-4 accent-primary"
          disabled={candidate.already_matched}
          checked={candidate.already_matched || checked}
          onChange={() => onToggle(candidate.id)}
        />
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-2 text-sm font-medium text-ink">
            {candidate.business_name}
            {candidate.already_matched ? (
              <Badge tone="green">
                <CheckCircle2 aria-hidden className="size-3" /> Has it
              </Badge>
            ) : null}
            {candidate.covers_address ? (
              <Badge tone="mint">Covers the address</Badge>
            ) : null}
            {!candidate.claimed ? (
              <Badge tone="amber">Not claimed yet</Badge>
            ) : candidate.locked ? (
              <Badge tone="neutral">Locked: Free plan</Badge>
            ) : candidate.free_access ? (
              <Badge tone="blue">Free of charge</Badge>
            ) : null}
          </span>
          <span className="mt-0.5 flex flex-wrap items-center gap-x-3 text-xs text-subtle">
            <span className="flex items-center gap-1">
              <MapPin aria-hidden className="size-3" />
              {candidate.town}
              {candidate.distance_miles !== null
                ? ` · ${candidate.distance_miles} mi`
                : ""}
            </span>
            <span>{candidate.plan_name}</span>
            {candidate.rating_avg !== null ? (
              <span className="flex items-center gap-1">
                <Star aria-hidden className="size-3 fill-star text-star" />
                {candidate.rating_avg.toFixed(1)} ({candidate.review_count})
              </span>
            ) : null}
          </span>
        </span>
      </label>
    </li>
  );
}

function Enquiries() {
  const toast = useToast();
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [archivedView, setArchivedView] = useState(false);
  const query = useQuery({
    queryKey: ["admin", "enquiries", archivedView, page],
    queryFn: () => adminApi.enquiries(page, archivedView),
    placeholderData: keepPreviousData,
  });
  const archiving = useMutation({
    mutationFn: ({
      enquiry,
      archive,
    }: {
      enquiry: AdminEnquiry;
      archive: boolean;
    }) =>
      archive
        ? adminApi.archiveEnquiry(enquiry.id)
        : adminApi.restoreEnquiry(enquiry.id),
    onSuccess: (_saved, { archive }) => {
      toast.success(
        archive
          ? "Enquiry archived. Find it under Archived."
          : "Enquiry restored.",
      );
      void queryClient.invalidateQueries({ queryKey: ["admin"] });
    },
    onError: (error) =>
      toast.error(
        error instanceof ApiError
          ? error.message
          : "Couldn't update the enquiry.",
      ),
  });

  function show(archived: boolean) {
    setArchivedView(archived);
    setPage(1);
  }

  return (
    <>
      <div
        role="tablist"
        aria-label="Enquiries shown"
        className="mb-4 flex flex-wrap gap-2"
      >
        {[
          { archived: false, label: "Active" },
          { archived: true, label: "Archived" },
        ].map((item) => {
          const active = item.archived === archivedView;
          return (
            <button
              key={item.label}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => show(item.archived)}
              className={cn(
                "inline-flex cursor-pointer items-center rounded-full border px-3.5 py-1.5 text-[13px] font-medium transition-colors",
                active
                  ? "border-ink bg-ink text-white"
                  : "border-line bg-white text-ink hover:border-ink/30",
              )}
            >
              {item.label}
            </button>
          );
        })}
      </div>
      {query.isPending ? (
        <PageLoader />
      ) : query.isError ? (
        <ErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : (
        <Card>
          {archivedView ? (
            <Notice tone="info" className="m-4">
              Archived enquiries are hidden from the Active list and kept for
              your records. Use Restore to bring one back.
            </Notice>
          ) : null}
          {query.data.items.length === 0 ? (
            <EmptyState
              title={
                archivedView
                  ? "No archived enquiries"
                  : "No profile enquiries yet"
              }
            />
          ) : (
            <ul className="divide-y divide-line">
              {query.data.items.map((enquiry) => (
                <li key={enquiry.id} className="px-5 py-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-ink">
                      {enquiry.name} → {enquiry.installer_name}
                    </p>
                    <div className="flex items-center gap-2">
                      <Badge
                        tone={enquiry.sent_to_installer ? "green" : "amber"}
                      >
                        {enquiry.sent_to_installer
                          ? "Sent to installer"
                          : "For the team"}
                      </Badge>
                      <span className="text-xs text-subtle">
                        {timeAgo(enquiry.created_at)}
                      </span>
                      <Button
                        size="sm"
                        variant="ghost"
                        aria-label={`${archivedView ? "Restore" : "Archive"} the enquiry from ${enquiry.name}`}
                        icon={
                          archivedView ? (
                            <ArchiveRestore aria-hidden className="size-3.5" />
                          ) : (
                            <Archive aria-hidden className="size-3.5" />
                          )
                        }
                        loading={
                          archiving.isPending &&
                          archiving.variables?.enquiry.id === enquiry.id
                        }
                        onClick={() => {
                          if (
                            archivedView ||
                            window.confirm(
                              `Archive the enquiry from ${enquiry.name} to ${enquiry.installer_name}?\n\nIt is hidden from the Active list but kept, and the installer is not affected. You can restore it from Archived.`,
                            )
                          )
                            archiving.mutate({
                              enquiry,
                              archive: !archivedView,
                            });
                        }}
                      >
                        {archivedView ? "Restore" : "Archive"}
                      </Button>
                    </div>
                  </div>
                  <p className="mt-2 text-sm whitespace-pre-line text-ink">
                    {enquiry.message}
                  </p>
                  <p className="mt-2 text-[13px]">
                    <a
                      href={`mailto:${enquiry.email}`}
                      className="text-primary hover:underline"
                    >
                      {enquiry.email}
                    </a>
                    {enquiry.phone ? ` · ${enquiry.phone}` : ""}
                  </p>
                </li>
              ))}
            </ul>
          )}
          <Pagination
            page={page}
            pages={query.data.pages}
            total={query.data.total}
            onChange={setPage}
            noun="enquiries"
          />
        </Card>
      )}
    </>
  );
}
