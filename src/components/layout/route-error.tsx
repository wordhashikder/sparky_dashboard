import { RotateCw, TriangleAlert } from "lucide-react";
import { useEffect, useState } from "react";
import { useRouteError } from "react-router";
import { Centered } from "@/components/layout/app-shell";
import { Button, ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState, PageLoader } from "@/components/ui/states";
import { isStaleBuildError, reloadOnce } from "@/lib/stale-build";

/**
 * What a person sees when a screen fails to load or crashes, instead of the
 * router's developer message. A screen file that vanished because the
 * Dashboard was updated while the tab was open reloads by itself, once.
 * `standalone` centres it on an empty page (outside the dashboard layout).
 */
export function RouteError({ standalone = false }: { standalone?: boolean }) {
  const error = useRouteError();
  const stale = isStaleBuildError(error);
  const [updating, setUpdating] = useState(stale);

  useEffect(() => {
    if (stale) {
      if (!reloadOnce()) setUpdating(false);
      return;
    }
    // The details stay in the browser console for whoever supports the site.
    console.error(error);
  }, [error, stale]);

  const content = updating ? (
    <PageLoader label="Updating to the latest version…" />
  ) : (
    <Card>
      <EmptyState
        icon={
          <TriangleAlert aria-hidden className="size-6" strokeWidth={1.75} />
        }
        title={
          stale
            ? "The dashboard has been updated"
            : "This page couldn't be shown"
        }
        text={
          stale
            ? "Please reload to get the latest version."
            : "Please reload the page. If it keeps happening, tell the team and include what you were doing."
        }
        action={
          <div className="flex flex-wrap justify-center gap-2">
            <Button onClick={() => window.location.reload()}>
              <RotateCw aria-hidden className="size-4" />
              Reload page
            </Button>
            <ButtonLink to="/" variant="outline">
              Go to your dashboard
            </ButtonLink>
          </div>
        }
      />
    </Card>
  );
  return standalone ? (
    <Centered>
      <div className="w-full max-w-lg">{content}</div>
    </Centered>
  ) : (
    content
  );
}
