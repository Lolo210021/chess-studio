import { useEffect, useRef, useState } from 'react'
import { Button } from '../components/ui/Button'
import { useToast } from '../components/ui/Toast'
import { useStore } from '../store/useStore'
import { APP_VERSION } from '../lib/version'
import { PageHeader } from '../components/ui/PageHeader'
import { Icon } from '../components/ui/Icon'
import { useI18n } from '../lib/i18n'

export interface AccountInfo {
  name: string
  email: string
  provider: 'local' | 'google'
  picture?: string
}

/**
 * Compte Chess Studio.
 * - Compte local : stocké dans le navigateur, immédiat, aucune donnée envoyée.
 * - Google : Google Identity Services est chargé uniquement si un Client ID
 *   a été configuré (bouton "Google"). Sans backend, le jeton ID décodé
 *   côté client suffit pour personnaliser l'app (nom, avatar) ; il n'est
 *   JAMAIS envoyé à un serveur tiers.
 */
export default function AccountPage() {
  const { t } = useI18n()
  const account = useStore((s) => s.account)
  const setAccount = useStore((s) => s.setAccount)
  const { notify } = useToast()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [googleClientId, setGoogleClientId] = useState('')
  const googleBtn = useRef<HTMLDivElement>(null)
  const loadedRef = useRef(false)

  // Affichage du bouton Google si un Client ID est déjà enregistré
  useEffect(() => {
    const saved = localStorage.getItem('cs-google-client-id')
    if (saved) setGoogleClientId(saved)
  }, [])

  useEffect(() => {
    if (!googleClientId || account?.provider === 'google' || loadedRef.current) return
    const script = document.createElement('script')
    script.src = 'https://accounts.google.com/gsi/client'
    script.async = true
    script.onload = () => {
      const gsi = (window as unknown as { google?: { accounts?: { id?: { initialize: (o: unknown) => void; renderButton: (el: HTMLElement, o: unknown) => void } } } }).google
      if (!gsi?.accounts?.id || !googleBtn.current) return
      gsi.accounts.id.initialize({
        client_id: googleClientId,
        callback: (resp: { credential?: string }) => {
          try {
            const part = resp.credential!.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')
            const padded = part + '='.repeat((4 - (part.length % 4)) % 4)
            const payload = JSON.parse(atob(padded)) as { name?: string; email?: string; picture?: string }
            const name = (payload.name ?? t('account.defaultName')).replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 40) || t('account.defaultName')
            const email = (payload.email ?? '').trim().slice(0, 120)
            // N'accepter que les avatars servis par Google : une URL arbitraire
            // ferait fuiter l'IP de l'utilisateur vers un tiers.
            const picture = typeof payload.picture === 'string' && /^https:\/\/lh3\.googleusercontent\.com\//.test(payload.picture)
              ? payload.picture
              : undefined
            setAccount({ name, email, provider: 'google', picture })
            notify(t('account.toast.google'), 'success')
          } catch {
            notify(t('account.toast.googleError'), 'error')
          }
        },
      })
      gsi.accounts.id.renderButton(googleBtn.current, { theme: 'outline', size: 'large', width: 280, text: 'signin_with' })
    }
    document.head.appendChild(script)
    loadedRef.current = true
    return () => { script.remove(); loadedRef.current = false }
  }, [googleClientId, account?.provider, setAccount, notify])

  const saveLocal = () => {
    if (!name.trim()) { notify(t('account.toast.nameRequired'), 'error'); return }
    setAccount({ name: name.trim(), email: email.trim(), provider: 'local' })
    notify(t('account.toast.localCreated'), 'success')
  }

  const saveClientId = () => {
    const id = googleClientId.trim()
    if (!/^\d+-[a-z0-9-]+\.apps\.googleusercontent\.com$/i.test(id)) {
      notify(t('account.toast.clientIdInvalid'), 'error')
      return
    }
    localStorage.setItem('cs-google-client-id', id)
    setGoogleClientId(id)
    notify(t('account.toast.clientIdSaved'), 'info')
  }

  const logout = () => {
    setAccount(null)
    notify(t('account.toast.logout'), 'info')
  }

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <PageHeader
        eyebrow={t('account.eyebrow')}
        title={t('app.compte')}
        subtitle={t('account.subtitle', { version: APP_VERSION })}
      />

      {account ? (
        <section className="card flex items-center gap-4">
          <span className="grid h-14 w-14 place-items-center overflow-hidden rounded-full text-2xl" style={{ background: 'var(--accent-soft)', color: 'var(--accent)' }} aria-hidden>
            {account.picture ? <img src={account.picture} alt="" referrerPolicy="no-referrer" className="h-full w-full rounded-full object-cover" /> : account.name[0]?.toUpperCase() ?? <Icon name="user" size={22} />}
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-lg font-bold">{account.name}</p>
            <p className="truncate text-sm text-[var(--text-dim)]">{account.email || '—'} · via {account.provider === 'google' ? 'Google' : t('account.viaLocal')}</p>
          </div>
          <Button variant="danger" onClick={logout}>{t('account.logout')}</Button>
        </section>
      ) : (
        <>
          <section className="card space-y-3">
            <h3 className="label">{t('account.createTitle')}</h3>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="text-xs text-[var(--text-dim)]">{t('account.nameLabel')}</label>
                <input className="input mt-0.5" value={name} onChange={(e) => setName(e.target.value)} placeholder={t('account.namePlaceholder')} />
              </div>
              <div>
                <label className="text-xs text-[var(--text-dim)]">{t('account.emailLabel')}</label>
                <input className="input mt-0.5" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder={t('account.emailPlaceholder')} />
              </div>
            </div>
            <Button variant="primary" onClick={saveLocal}>{t('account.createButton')}</Button>
            <p className="text-xs text-[var(--text-dim)]">{t('account.localNote')}</p>
          </section>

          <section className="card space-y-3">
            <h3 className="label">{t('account.googleTitle')}</h3>
            <p className="text-[13px] text-[var(--text-soft)]">
              {t('account.googleDesc1')} <strong>Client ID OAuth</strong> {t('account.googleDesc2')}
            </p>
            <div className="flex flex-wrap items-end gap-2">
              <div className="min-w-64 flex-1">
                <label className="text-xs text-[var(--text-dim)]">Google OAuth Client ID</label>
                <input className="input mt-0.5 font-mono text-xs" value={googleClientId} onChange={(e) => setGoogleClientId(e.target.value)} placeholder="1234…apps.googleusercontent.com" />
              </div>
              <Button variant="secondary" onClick={saveClientId}>{t('account.saveClientId')}</Button>
            </div>
            <div ref={googleBtn} />
            <p className="text-xs text-[var(--text-dim)]">
              {t('account.compliance')}{' '}
              <a className="underline" href="#/legal">{t('account.legalLink')}</a>.
            </p>
          </section>
        </>
      )}
    </div>
  )
}
