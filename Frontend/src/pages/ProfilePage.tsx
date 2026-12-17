import { useEffect, useState } from 'react'
import { getProfile, updateProfile, type ProfileDto, type UpdateProfileRequest } from '../api/client'
import { useAuth } from '../auth/useAuth'
import { useToast } from '../components/useToast'
import { IconBuilding, IconUser } from '../components/Icons'
import { ConfirmDialog, LoadingPane } from '../components/ui'
import { ErrorAlert } from '../lib/form'
import { formatDate, initials } from '../components/format'

const fields = [
  ['firstName', 'First name', 'given-name', 100],
  ['lastName', 'Last name', 'family-name', 100],
  ['preferredName', 'Preferred name', 'nickname', 80],
  ['workPhone', 'Work phone', 'tel', 30],
  ['workLocation', 'Work location', 'off', 100],
  ['email', 'Work email', 'email', 255],
] as const

function editable(profile: ProfileDto): UpdateProfileRequest {
  return {
    firstName: profile.firstName ?? '', lastName: profile.lastName ?? '', email: profile.email,
    preferredName: profile.preferredName ?? '', workPhone: profile.workPhone ?? '', workLocation: profile.workLocation ?? '',
  }
}

export function ProfilePage() {
  const { updateUser } = useAuth()
  const toast = useToast()
  const [profile, setProfile] = useState<ProfileDto>()
  const [form, setForm] = useState<UpdateProfileRequest>()
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)
  const [busy, setBusy] = useState(false)
  const [confirm, setConfirm] = useState(false)

  useEffect(() => {
    let cancelled = false
    getProfile().then(data => {
      if (cancelled) return
      setProfile(data)
      setForm(editable(data))
    }).catch(err => { if (!cancelled) setError(err.message) })
    return () => { cancelled = true }
  }, [attempt])

  if (!profile || !form) return error
    ? <ErrorAlert message={error} onRetry={() => { setError(''); setAttempt(n => n + 1) }} />
    : <LoadingPane label="Loading profile…" />

  const saved = editable(profile)
  const dirty = fields.some(([key]) => form[key].trim() !== saved[key])
  const save = async () => {
    setBusy(true)
    setError('')
    try {
      const updated = await updateProfile(form)
      const next = { ...profile, ...updated, id: profile.id }
      setProfile(next)
      setForm(editable(next))
      updateUser({ fullName: updated.fullName, preferredName: updated.preferredName, email: updated.email })
      toast.success('Profile saved')
    } finally {
      setBusy(false)
    }
  }
  const details = [
    ['Organization', profile.organizationName],
    ['Employee code', profile.employeeCode],
    ['Department', profile.departmentName],
    ['Department manager', profile.managerName ?? 'Unassigned'],
    ['Joined', profile.dateOfJoining && formatDate(profile.dateOfJoining)],
    ['Access', profile.roles.join(' · ')],
  ]
  return (
    <>
      <div className="profile-banner">
        <div className="avatar avatar-lg">{initials(profile.fullName || profile.email)}</div>
        <div><h1>{profile.fullName}</h1><div>{profile.email}</div></div>
      </div>
      <div className="grid-main">
        <section className="card card-pad">
          <h2 className="card-title"><IconUser />Personal details</h2>
          <p className="muted">Your preferred name appears in your dashboard greeting. Use your work email to sign in.</p>
          <form className="form-grid profile-form" onSubmit={event => {
            event.preventDefault()
            if (busy || !dirty) return
            if (form.email.trim().toLowerCase() !== profile.email.toLowerCase()) setConfirm(true)
            else void save().catch(err => setError(err.message))
          }}>
            {fields.map(([key, label, autoComplete, maxLength]) => {
              const required = key === 'firstName' || key === 'lastName' || key === 'email'
              return (
                <div className="field" key={key}>
                  <label htmlFor={key}>{label}{required && <span className="req"> *</span>}</label>
                  <input className="input" id={key} autoComplete={autoComplete} maxLength={maxLength}
                    type={key === 'email' ? 'email' : key === 'workPhone' ? 'tel' : 'text'}
                    disabled={busy} required={required} value={form[key]}
                    onChange={e => { setError(''); setForm({ ...form, [key]: e.target.value }) }} />
                </div>
              )
            })}
            {error && <div className="full"><ErrorAlert message={error} /></div>}
            <div className="full profile-actions">
              <button type="button" disabled={!dirty || busy} className="btn btn-secondary"
                onClick={() => { setForm(saved); setError('') }}>Reset</button>
              <button type="submit" className="btn btn-primary" disabled={!dirty || busy}>{busy ? 'Saving…' : 'Save changes'}</button>
            </div>
          </form>
        </section>
        <section className="card card-pad">
          <h2 className="card-title"><IconBuilding />Employment details</h2>
          <dl className="employment">{details.map(([label, value]) =>
            <div key={label}><dt>{label}</dt><dd>{value || '—'}</dd></div>)}</dl>
          <p className="muted">Contact HR to correct these details.</p>
        </section>
      </div>
      {confirm && <ConfirmDialog title="Change your sign-in email?" confirmLabel="Save changes"
        onClose={() => setConfirm(false)} onConfirm={save}>
        <p>You’ll use <strong>{form.email.trim()}</strong> the next time you sign in. Your other profile changes will also be saved.</p>
      </ConfirmDialog>}
    </>
  )
}
