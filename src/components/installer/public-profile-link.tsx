import type { ReactNode } from "react";
import { useToast } from "@/components/ui/toast";
import { ApiError } from "@/lib/api";
import { siteLinks } from "@/lib/config";
import { publicProfileApi } from "@/lib/endpoints";
import type { InstallerStatus } from "@/lib/types";

/**
 * A link to an installer's profile page on the website.
 *
 * An approved profile is public, so this is a plain link. One that is waiting for approval
 * has no public page: the business's owner and the team open it through a short-lived
 * preview link made here, and the website shows it at its normal address under a
 * "Waiting for approval" notice. Any other status keeps the plain link, as before.
 */
export function PublicProfileLink({
  slug,
  status,
  className,
  onOpen,
  children,
}: {
  slug: string;
  status: InstallerStatus;
  className: string;
  /** Called when the link is used (for example, to close the menu it sits in). */
  onOpen?: () => void;
  children: ReactNode;
}) {
  const toast = useToast();

  if (status !== "pending") {
    return (
      <a
        href={siteLinks.installer(slug)}
        target="_blank"
        rel="noopener noreferrer"
        onClick={onOpen}
        className={className}
      >
        {children}
      </a>
    );
  }

  async function open() {
    onOpen?.();
    // Opened first, while the click is still fresh, so the browser does not block it.
    const tab = window.open("", "_blank");
    if (tab) tab.opener = null;
    try {
      const { token } = await publicProfileApi.previewLink(slug);
      const url = `${siteLinks.installer(slug)}?preview=${encodeURIComponent(token)}`;
      if (tab) tab.location.href = url;
      else window.location.assign(url);
    } catch (error) {
      tab?.close();
      toast.error(
        error instanceof ApiError
          ? error.message
          : "Couldn't open the profile. Please try again.",
      );
    }
  }

  return (
    <button type="button" onClick={() => void open()} className={className}>
      {children}
    </button>
  );
}
