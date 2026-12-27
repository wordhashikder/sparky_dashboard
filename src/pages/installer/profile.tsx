import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ExternalLink, ImagePlus, Trash2, Upload } from "lucide-react";
import { type FormEvent, type ReactNode, useRef, useState } from "react";
import { Link } from "react-router";
import { ChangePasswordCard } from "@/components/account/change-password";
import { PublicProfileLink } from "@/components/installer/public-profile-link";
import { UpgradeCard } from "@/components/installer/upgrade-card";
import { Badge, statusTone } from "@/components/ui/badge";
import { Button, ButtonLink } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Checkbox, Field, Input, Notice, Textarea } from "@/components/ui/form";
import { PageHeader } from "@/components/ui/page-header";
import { ErrorState, PageLoader } from "@/components/ui/states";
import { useToast } from "@/components/ui/toast";
import { ApiError } from "@/lib/api";
import { MAX_COVERAGE_MILES } from "@/lib/config";
import { installerApi } from "@/lib/endpoints";
import { formatDate } from "@/lib/format";
import { checkImage, IMAGE_ACCEPT } from "@/lib/image-upload";
import {
  installerStatusLabels,
  serviceLabels,
  subscriptionLabels,
} from "@/lib/labels";
import { useAccreditationSchemes } from "@/lib/queries";
import type {
  InstallerProfile,
  InstallerUpdate,
  ServiceKey,
} from "@/lib/types";

const PROFILE_KEY = ["installer", "profile"];

export default function ProfilePage() {
  const query = useQuery({
    queryKey: PROFILE_KEY,
    queryFn: installerApi.profile,
  });
  if (query.isPending) return <PageLoader />;
  if (query.isError)
    return (
      <ErrorState error={query.error} onRetry={() => void query.refetch()} />
    );
  const profile = query.data;

  return (
    <>
      <PageHeader
        title="Profile settings"
        description="What homeowners see on your public profile, your membership and your sign-in."
        actions={
          <PublicProfileLink
            slug={profile.slug}
            status={profile.status}
            className="inline-flex h-10 items-center gap-2 rounded-lg border border-line bg-white px-4 text-sm font-semibold text-ink hover:border-ink/30"
          >
            View public profile
            <ExternalLink aria-hidden className="size-4" />
          </PublicProfileLink>
        }
      />
      <div className="grid gap-6 xl:grid-cols-[1fr_340px]">
        <div className="space-y-6">
          <BusinessDetails profile={profile} />
          <AboutCard profile={profile} />
          <ServicesCard profile={profile} />
          <AccreditationsCard profile={profile} />
          <MediaCard profile={profile} />
        </div>
        <div className="space-y-6">
          <MembershipCard profile={profile} />
          <ChangePasswordCard />
        </div>
      </div>
    </>
  );
}

/** Saves a partial update, showing field errors next to their inputs. */
function useSave(onSaved?: () => void) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const mutation = useMutation({
    mutationFn: (body: InstallerUpdate) => installerApi.updateProfile(body),
    onSuccess: (profile) => {
      queryClient.setQueryData(PROFILE_KEY, profile);
      setErrors({});
      toast.success("Saved.");
      onSaved?.();
    },
    onError: (error) => {
      if (error instanceof ApiError && error.fields) setErrors(error.fields);
      toast.error(
        error instanceof ApiError
          ? error.message
          : "Couldn't save your changes.",
      );
    },
  });
  return { save: mutation.mutate, saving: mutation.isPending, errors };
}

function text(form: FormData, name: string) {
  return String(form.get(name) ?? "").trim();
}

function Section({
  title,
  description,
  onSubmit,
  saving,
  children,
}: {
  title: string;
  description?: string;
  onSubmit: (form: FormData) => void;
  saving: boolean;
  children: ReactNode;
}) {
  return (
    <Card>
      <CardHeader title={title} description={description} />
      <CardBody>
        <form
          onSubmit={(event: FormEvent<HTMLFormElement>) => {
            event.preventDefault();
            onSubmit(new FormData(event.currentTarget));
          }}
          className="space-y-4"
          noValidate
        >
          {children}
          <div className="pt-1">
            <Button type="submit" loading={saving}>
              Save changes
            </Button>
          </div>
        </form>
      </CardBody>
    </Card>
  );
}

function BusinessDetails({ profile }: { profile: InstallerProfile }) {
  const { save, saving, errors } = useSave();
  return (
    <Section
      title="Business details"
      description="Your trading name, contact details and where you're based."
      saving={saving}
      onSubmit={(form) =>
        save({
          business_name: text(form, "business_name"),
          contact_name: text(form, "contact_name"),
          phone: text(form, "phone"),
          website_url: text(form, "website_url") || null,
          company_number: text(form, "company_number") || null,
          base_postcode: text(form, "base_postcode"),
          coverage_radius_miles: Number(form.get("coverage_radius_miles")),
          years_experience: text(form, "years_experience")
            ? Number(form.get("years_experience"))
            : null,
        })
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          label="Business name"
          htmlFor="business_name"
          error={errors.business_name}
        >
          <Input
            id="business_name"
            name="business_name"
            defaultValue={profile.business_name}
            maxLength={120}
          />
        </Field>
        <Field
          label="Contact name"
          htmlFor="contact_name"
          error={errors.contact_name}
        >
          <Input
            id="contact_name"
            name="contact_name"
            defaultValue={profile.contact_name}
            maxLength={80}
          />
        </Field>
        <Field label="Phone" htmlFor="phone" error={errors.phone}>
          <Input
            id="phone"
            name="phone"
            type="tel"
            defaultValue={profile.phone}
          />
        </Field>
        <Field
          label="Website (optional)"
          htmlFor="website_url"
          error={errors.website_url}
        >
          <Input
            id="website_url"
            name="website_url"
            type="url"
            defaultValue={profile.website_url ?? ""}
            placeholder="https://"
          />
        </Field>
        <Field
          label="Base postcode"
          htmlFor="base_postcode"
          error={errors.base_postcode}
          hint="Where your service area is measured from."
        >
          <Input
            id="base_postcode"
            name="base_postcode"
            defaultValue={profile.base_postcode}
            className="uppercase"
          />
        </Field>
        <Field
          label="Service radius (miles)"
          htmlFor="coverage_radius_miles"
          error={errors.coverage_radius_miles}
          hint={`Up to ${MAX_COVERAGE_MILES.toLocaleString("en-GB")} miles, for companies that work nationwide.`}
        >
          <Input
            id="coverage_radius_miles"
            name="coverage_radius_miles"
            type="number"
            min={1}
            max={MAX_COVERAGE_MILES}
            defaultValue={profile.coverage_radius_miles}
          />
        </Field>
        <Field
          label="Companies House number (optional)"
          htmlFor="company_number"
          error={errors.company_number}
          hint="Used for verification, not shown publicly."
        >
          <Input
            id="company_number"
            name="company_number"
            defaultValue={profile.company_number ?? ""}
            className="uppercase"
            maxLength={8}
          />
        </Field>
        <Field
          label="Years of experience (optional)"
          htmlFor="years_experience"
          error={errors.years_experience}
          hint="Shown on your public profile."
        >
          <Input
            id="years_experience"
            name="years_experience"
            type="number"
            min={0}
            max={80}
            defaultValue={profile.years_experience ?? ""}
          />
        </Field>
      </div>
    </Section>
  );
}

function AboutCard({ profile }: { profile: InstallerProfile }) {
  const { save, saving, errors } = useSave();
  const [tagline, setTagline] = useState(profile.tagline ?? "");
  return (
    <Section
      title="About your business"
      description="Shown at the top of your profile and in search results."
      saving={saving}
      onSubmit={(form) =>
        save({
          tagline: text(form, "tagline") || null,
          description: text(form, "description") || null,
        })
      }
    >
      <Field
        label="Tagline"
        htmlFor="tagline"
        error={errors.tagline}
        aside={`${tagline.length}/120`}
      >
        <Input
          id="tagline"
          name="tagline"
          value={tagline}
          onChange={(e) => setTagline(e.target.value)}
          maxLength={120}
        />
      </Field>
      <Field
        label="Description"
        htmlFor="description"
        error={errors.description}
      >
        <Textarea
          id="description"
          name="description"
          rows={7}
          defaultValue={profile.description ?? ""}
          maxLength={4000}
        />
      </Field>
    </Section>
  );
}

function ServicesCard({ profile }: { profile: InstallerProfile }) {
  const { save, saving, errors } = useSave();
  return (
    <Section
      title="Services and areas"
      description="The work you do and the towns you cover."
      saving={saving}
      onSubmit={(form) =>
        save({
          services: form.getAll("services").map(String) as ServiceKey[],
          areas_covered: text(form, "areas_covered")
            .split(",")
            .map((area) => area.trim())
            .filter(Boolean),
        })
      }
    >
      <fieldset>
        <legend className="mb-2 text-[13px] font-semibold text-ink">
          Services
        </legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {(Object.keys(serviceLabels) as ServiceKey[]).map((key) => (
            <Checkbox
              key={key}
              name="services"
              value={key}
              // A profile with no services yet starts with every one ticked.
              defaultChecked={
                profile.services.length === 0 || profile.services.includes(key)
              }
              label={serviceLabels[key]}
            />
          ))}
        </div>
        {errors.services ? (
          <p className="mt-1.5 text-xs text-red-600">{errors.services}</p>
        ) : null}
        {profile.public_service_limit !== null ? (
          <p className="mt-2 text-xs text-subtle">
            The {profile.plan_name} plan shows your first{" "}
            {profile.public_service_limit === 1
              ? "service"
              : `${profile.public_service_limit} services`}{" "}
            publicly.
          </p>
        ) : null}
      </fieldset>
      <Field
        label="Areas covered"
        htmlFor="areas_covered"
        error={errors.areas_covered}
        hint="Separate towns with commas, e.g. Manchester, Salford, Stockport (up to 20)."
      >
        <Input
          id="areas_covered"
          name="areas_covered"
          defaultValue={profile.areas_covered.join(", ")}
        />
      </Field>
    </Section>
  );
}

function AccreditationsCard({ profile }: { profile: InstallerProfile }) {
  const { save, saving, errors } = useSave();
  const held = new Map(
    profile.accreditations.map((item) => [item.scheme, item]),
  );
  // The schemes on offer, plus any already held that the team has since switched off.
  const schemes = (useAccreditationSchemes().data ?? []).filter(
    (scheme) => scheme.is_active || held.has(scheme.key),
  );
  return (
    <Section
      title="Accreditations"
      description="Tick the schemes you belong to. The PickASparky team verifies each one."
      saving={saving}
      onSubmit={(form) =>
        save({
          accreditations: schemes
            .filter((scheme) => form.get(`acc-${scheme.key}`) === "on")
            .map((scheme) => ({
              scheme: scheme.key,
              registration_number: text(form, `reg-${scheme.key}`) || null,
            })),
        })
      }
    >
      {errors.accreditations ? (
        <Notice tone="error">{errors.accreditations}</Notice>
      ) : null}
      <div className="divide-y divide-line rounded-xl border border-line">
        {schemes.map((scheme) => {
          const item = held.get(scheme.key);
          return (
            <div
              key={scheme.key}
              className="flex flex-wrap items-center gap-3 px-4 py-3"
            >
              <Checkbox
                name={`acc-${scheme.key}`}
                defaultChecked={!!item}
                label={scheme.name}
                className="w-32"
              />
              <label className="sr-only" htmlFor={`reg-${scheme.key}`}>
                {scheme.name} registration number
              </label>
              <Input
                id={`reg-${scheme.key}`}
                name={`reg-${scheme.key}`}
                defaultValue={item?.registration_number ?? ""}
                placeholder="Registration number (optional)"
                className="h-9 max-w-64 flex-1"
                maxLength={60}
              />
              {item ? (
                <Badge tone={item.verified ? "green" : "amber"}>
                  {item.verified ? "Verified" : "Awaiting check"}
                </Badge>
              ) : null}
            </div>
          );
        })}
      </div>
    </Section>
  );
}

function MediaCard({ profile }: { profile: InstallerProfile }) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const logoInput = useRef<HTMLInputElement>(null);
  const photoInput = useRef<HTMLInputElement>(null);
  // The reason the last upload could not go ahead. It stays on screen until the next
  // attempt, so a refusal is never missed (a toast alone can disappear unread).
  const [problem, setProblem] = useState<string | null>(null);
  const onError = (error: unknown) =>
    setProblem(
      error instanceof ApiError
        ? error.message
        : "The upload didn't go through. Check your connection and try again.",
    );
  const refresh = () =>
    queryClient.invalidateQueries({ queryKey: PROFILE_KEY });

  const logo = useMutation({
    mutationFn: installerApi.uploadLogo,
    onMutate: () => setProblem(null),
    onSuccess: (updated) => {
      queryClient.setQueryData(PROFILE_KEY, updated);
      toast.success("Logo updated.");
    },
    onError,
  });
  const photo = useMutation({
    mutationFn: (file: File) =>
      installerApi.uploadPhoto(file, `${profile.business_name} installation`),
    onMutate: () => setProblem(null),
    onSuccess: () => {
      void refresh();
      toast.success("Photo added.");
    },
    onError,
  });
  const remove = useMutation({
    mutationFn: installerApi.deletePhoto,
    onSuccess: () => {
      void refresh();
      toast.success("Photo removed.");
    },
    onError,
  });

  const used = profile.photos.length;
  const limit = profile.max_gallery_photos;

  /** Check the picked file first, so a refusal always says why. */
  function pick(file: File | undefined, send: (file: File) => void) {
    if (!file) return;
    const reason = checkImage(file);
    if (reason) {
      setProblem(reason);
      return;
    }
    setProblem(null);
    send(file);
  }

  function addPhoto() {
    if (limit === 0) {
      setProblem(
        `Gallery photos aren't included in the ${profile.plan_name} plan. See Plan & billing for the plans that include them.`,
      );
    } else if (used >= limit) {
      setProblem(
        `You've used all ${limit} gallery photos in the ${profile.plan_name} plan. Remove a photo to add another, or see Plan & billing for a larger gallery.`,
      );
    } else {
      photoInput.current?.click();
    }
  }

  const accept = IMAGE_ACCEPT;
  return (
    <Card>
      <CardHeader
        title="Logo and photos"
        description="JPEG, PNG or WebP, up to 5 MB each."
      />
      <CardBody className="space-y-6">
        {problem ? <Notice tone="error">{problem}</Notice> : null}
        <div className="flex items-center gap-4">
          <div className="flex size-20 items-center justify-center overflow-hidden rounded-xl border border-line bg-surface">
            {profile.logo_url ? (
              <img
                src={profile.logo_url}
                alt=""
                className="size-full object-contain"
              />
            ) : (
              <ImagePlus aria-hidden className="size-6 text-subtle" />
            )}
          </div>
          <input
            ref={logoInput}
            type="file"
            accept={accept}
            className="sr-only"
            tabIndex={-1}
            aria-hidden
            onChange={(event) => {
              pick(event.target.files?.[0], (file) => logo.mutate(file));
              event.target.value = "";
            }}
          />
          <Button
            variant="outline"
            loading={logo.isPending}
            onClick={() => logoInput.current?.click()}
            icon={<Upload aria-hidden className="size-4" />}
          >
            {profile.logo_url ? "Replace logo" : "Upload logo"}
          </Button>
        </div>

        <div>
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-[13px] font-semibold">
              Gallery
              {limit > 0 ? (
                <span className="ml-2 font-normal text-subtle">
                  {used} of {limit} photos used
                </span>
              ) : null}
            </h3>
            <input
              ref={photoInput}
              type="file"
              accept={accept}
              className="sr-only"
              tabIndex={-1}
              aria-hidden
              onChange={(event) => {
                pick(event.target.files?.[0], (file) => photo.mutate(file));
                event.target.value = "";
              }}
            />
            <Button
              size="sm"
              variant="outline"
              loading={photo.isPending}
              onClick={addPhoto}
              icon={<ImagePlus aria-hidden className="size-4" />}
            >
              Add photo
            </Button>
          </div>
          {profile.max_gallery_photos === 0 ? (
            <p className="text-xs text-subtle">
              Gallery photos aren't included in the {profile.plan_name} plan.
              See{" "}
              <Link to="/billing" className="font-semibold text-primary">
                Plan &amp; billing
              </Link>{" "}
              for the plans that include them.
            </p>
          ) : profile.photos.length === 0 ? (
            <p className="text-sm">
              No photos yet. Show homeowners your best installations.
            </p>
          ) : (
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
              {profile.photos.map((item) => (
                <li
                  key={item.id}
                  className="group relative overflow-hidden rounded-lg border border-line"
                >
                  <img
                    src={item.url}
                    alt={item.alt ?? ""}
                    className="aspect-[4/3] w-full object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (window.confirm("Remove this photo?"))
                        remove.mutate(item.id);
                    }}
                    className="absolute top-2 right-2 cursor-pointer rounded-md bg-white/90 p-1.5 text-red-600 shadow-soft hover:bg-white"
                    aria-label="Remove photo"
                  >
                    <Trash2 aria-hidden className="size-4" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </CardBody>
    </Card>
  );
}

function MembershipCard({ profile }: { profile: InstallerProfile }) {
  return (
    <>
      <Card>
        <CardHeader title="Membership" />
        <CardBody className="space-y-3 text-sm">
          <Row label="Plan">
            <Badge tone={statusTone[profile.plan]}>{profile.plan_name}</Badge>
          </Row>
          <Row label="Listing">
            <Badge tone={statusTone[profile.status]}>
              {installerStatusLabels[profile.status]}
            </Badge>
          </Row>
          <Row label="Subscription">
            {subscriptionLabels[profile.subscription_status]}
          </Row>
          {profile.current_period_end ? (
            <Row label={profile.cancel_at_period_end ? "Ends" : "Renews"}>
              {formatDate(profile.current_period_end)}
            </Row>
          ) : null}
          <ButtonLink to="/billing" variant="outline" className="mt-2 w-full">
            Plan &amp; billing
          </ButtonLink>
        </CardBody>
      </Card>
      {profile.plan === "free" ? <UpgradeCard compact /> : null}
    </>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span>{label}</span>
      <span className="text-ink">{children}</span>
    </div>
  );
}
