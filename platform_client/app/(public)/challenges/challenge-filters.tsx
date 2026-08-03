"use client"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { useRouter } from "next/navigation"
import { useState } from "react"

type Props = {
  initial: {
    q: string
    tags: string
    startsAfter: string
    startsBefore: string
    endsAfter: string
    endsBefore: string
    registrationOpen: boolean
    submissionsOpen: boolean
  }
}

export function ChallengeFilters({ initial }: Props) {
  const router = useRouter()
  const [q, setQ] = useState(initial.q)
  const [tags, setTags] = useState(initial.tags)
  const [startsAfter, setStartsAfter] = useState(initial.startsAfter)
  const [startsBefore, setStartsBefore] = useState(initial.startsBefore)
  const [endsAfter, setEndsAfter] = useState(initial.endsAfter)
  const [endsBefore, setEndsBefore] = useState(initial.endsBefore)
  const [registrationOpen, setRegistrationOpen] = useState(
    initial.registrationOpen
  )
  const [submissionsOpen, setSubmissionsOpen] = useState(
    initial.submissionsOpen
  )

  function apply(e: React.FormEvent) {
    e.preventDefault()
    const p = new URLSearchParams()
    if (q.trim()) p.set("q", q.trim())
    if (tags.trim()) p.set("tags", tags.trim())
    if (startsAfter) p.set("startsAfter", startsAfter)
    if (startsBefore) p.set("startsBefore", startsBefore)
    if (endsAfter) p.set("endsAfter", endsAfter)
    if (endsBefore) p.set("endsBefore", endsBefore)
    if (registrationOpen) p.set("registrationOpen", "1")
    if (submissionsOpen) p.set("submissionsOpen", "1")
    const qs = p.toString()
    router.push(qs ? `/challenges?${qs}` : "/challenges")
  }

  return (
    <form onSubmit={apply} className="space-y-4 rounded-xl border bg-card p-4">
      <p className="text-sm font-semibold">Filters</p>
      <div className="space-y-2">
        <Label htmlFor="q">Search</Label>
        <Input
          id="q"
          name="q"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Title or keywords"
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="tags">Tags (match any)</Label>
        <Input
          id="tags"
          name="tags"
          value={tags}
          onChange={(e) => setTags(e.target.value)}
          placeholder="e.g. ai, climate"
        />
      </div>
      <fieldset className="space-y-3">
        <legend className="text-sm font-medium">Schedule</legend>
        <DateFilter
          label="Starts on or after"
          value={startsAfter}
          onChange={setStartsAfter}
        />
        <DateFilter
          label="Starts on or before"
          value={startsBefore}
          onChange={setStartsBefore}
        />
        <DateFilter
          label="Ends on or after"
          value={endsAfter}
          onChange={setEndsAfter}
        />
        <DateFilter
          label="Ends on or before"
          value={endsBefore}
          onChange={setEndsBefore}
        />
      </fieldset>
      <fieldset className="space-y-3">
        <legend className="text-sm font-medium">Open now</legend>
        <BooleanFilter
          label="Registration is open"
          checked={registrationOpen}
          onChange={setRegistrationOpen}
        />
        <BooleanFilter
          label="Submissions are open"
          checked={submissionsOpen}
          onChange={setSubmissionsOpen}
        />
      </fieldset>
      <p className="text-xs text-muted-foreground">
        Dates use UTC calendar boundaries. Location, eligibility, track, and
        custom sorting remain hidden because they are not public API inputs.
        Private identifiers are never placed in discovery URLs.
      </p>
      <div className="flex gap-2">
        <Button type="submit" className="flex-1">
          Apply
        </Button>
        <Button
          type="button"
          variant="outline"
          onClick={() => {
            setQ("")
            setTags("")
            setStartsAfter("")
            setStartsBefore("")
            setEndsAfter("")
            setEndsBefore("")
            setRegistrationOpen(false)
            setSubmissionsOpen(false)
            router.push("/challenges")
          }}
        >
          Reset
        </Button>
      </div>
    </form>
  )
}

function DateFilter({
  label,
  value,
  onChange,
}: {
  label: string
  value: string
  onChange: (value: string) => void
}) {
  const id = label.toLowerCase().replaceAll(" ", "-")
  return (
    <div className="space-y-1">
      <Label htmlFor={id} className="text-xs">
        {label}
      </Label>
      <Input
        id={id}
        type="date"
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    </div>
  )
}

function BooleanFilter({
  label,
  checked,
  onChange,
}: {
  label: string
  checked: boolean
  onChange: (checked: boolean) => void
}) {
  return (
    <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm">
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        className="size-4 accent-primary"
      />
      {label}
    </label>
  )
}
