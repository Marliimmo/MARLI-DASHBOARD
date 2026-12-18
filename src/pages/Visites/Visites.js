import React, { useEffect, useState } from 'react'
import Cookies from 'js-cookie'
import styles from './Visites.module.scss'

// Demandes de visite déposées sur les pages des biens, et disponibilités proposées en ligne
const SITE = 'https://marli-immobilier.com'
const STATUTS = {
  en_attente: 'À confirmer',
  proposee: 'Autre horaire proposé',
  confirmee: 'Confirmée',
  refusee: 'Refusée',
  annulee: 'Annulée',
}
const JOURS = [
  [1, 'Lundi'],
  [2, 'Mardi'],
  [3, 'Mercredi'],
  [4, 'Jeudi'],
  [5, 'Vendredi'],
  [6, 'Samedi'],
  [0, 'Dimanche'],
]

const appel = (url, options = {}) =>
  fetch(`${process.env.REACT_APP_API_URL}${url}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${Cookies.get('_marli_tk_log')}`,
    },
  })

const quand = (d) =>
  new Date(d).toLocaleString('fr-FR', {
    timeZone: 'Europe/Paris',
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    hour: '2-digit',
    minute: '2-digit',
  })
// « 9h-12h », « 9:00 - 12:30 », « 14h30-18h » -> « 09:00-12:00 »
const normaliserHeure = (t) => {
  const m = String(t).match(/^(\d{1,2})(?:[h:](\d{0,2}))?$/i)
  if (!m) return null
  return `${m[1].padStart(2, '0')}:${(m[2] || '0').padEnd(2, '0').slice(0, 2)}`
}
const normaliserPlage = (p) => {
  const [a, b] = p.replace(/\s/g, '').split(/[-–à]/)
  const debut = normaliserHeure(a || '')
  const fin = normaliserHeure(b || '')
  return debut && fin ? `${debut}-${fin}` : ''
}
const court = (d) => new Date(d).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' })

function CarteVisite({ v, recharger }) {
  const [message, setMessage] = useState('')
  const [autre, setAutre] = useState('')
  const [ouvert, setOuvert] = useState(false)
  const [envoi, setEnvoi] = useState(false)
  const [erreur, setErreur] = useState('')

  const agir = async (action, extra = {}) => {
    setErreur('')
    setEnvoi(true)
    const r = await appel(`/visite/demandes/${v._id}`, {
      method: 'PATCH',
      body: JSON.stringify({ action, message, ...extra }),
    }).catch(() => null)
    setEnvoi(false)
    if (r && r.ok) {
      setMessage('')
      setAutre('')
      setOuvert(false)
      recharger()
    } else {
      const d = r ? await r.json().catch(() => ({})) : {}
      setErreur(d.message || 'Action impossible. Reconnectez-vous puis réessayez.')
    }
  }
  const proposer = () => {
    if (!autre) return setErreur('Choisissez la date et l’heure à proposer.')
    agir('proposer', { creneau: new Date(autre).toISOString() })
  }
  const supprimer = async () => {
    if (!window.confirm(`Supprimer la demande de ${v.name} ?`)) return
    await appel(`/visite/demandes/${v._id}`, { method: 'DELETE' })
    recharger()
  }

  const ouverte = ['en_attente', 'proposee'].includes(v.statut)
  const ligne = (label, val) =>
    val ? (
      <li>
        <span>{label}</span>
        {val}
      </li>
    ) : null

  return (
    <div className={`${styles.carte} ${styles[v.statut]}`}>
      <div className={styles.entete}>
        <span className={styles.badge}>{STATUTS[v.statut]}</span>
        <span className={styles.date}>Reçue le {court(v.dateAdd)}</span>
        {!v.emailEnvoye && <span className={styles.alerte}>e-mail non reçu : demande visible uniquement ici</span>}
      </div>

      <h3 className={styles.creneau}>{quand(v.creneau)}</h3>
      {v.statut === 'proposee' && v.creneauPropose && (
        <p className={styles.propose}>Proposé à l’acquéreur : {quand(v.creneauPropose)} (en attente de sa réponse)</p>
      )}
      <p className={styles.bien}>
        <a href={`${SITE}/bien/${encodeURIComponent(v.ref)}`} target='_blank' rel='noreferrer'>
          {v.titre}
        </a>{' '}
        · réf. {v.ref}
      </p>

      <div className={styles.colonnes}>
        <div>
          <h4>{v.name}</h4>
          <p className={styles.contact}>
            <a href={`tel:${v.phone}`}>{v.phone}</a>
            <br />
            <a href={`mailto:${v.email}`}>{v.email}</a>
          </p>
        </div>
        <ul className={styles.projet}>
          {ligne('Budget', v.budget)}
          {ligne('Financement', v.financement)}
          {ligne('Projet', v.projet)}
          {ligne('Bien à vendre', v.vente)}
          {ligne('Échéance', v.delai)}
        </ul>
      </div>
      {v.criteres && (
        <p className={styles.texte}>
          <strong>Recherche :</strong> {v.criteres}
        </p>
      )}
      {v.message && (
        <p className={styles.texte}>
          <strong>Message :</strong> {v.message}
        </p>
      )}
      {v.messageAgence && (
        <p className={styles.texte}>
          <strong>Votre dernier mot :</strong> {v.messageAgence}
        </p>
      )}

      {(ouverte || v.statut === 'confirmee') && (
        <div className={styles.zoneActions}>
          <textarea
            placeholder='Message à l’acquéreur (facultatif), ajouté à l’e-mail : lieu de rendez-vous, digicode, raison…'
            value={message}
            onChange={(e) => setMessage(e.target.value)}
          />
          {ouvert && (
            <div className={styles.autre}>
              <label>
                Horaire à proposer
                <input type='datetime-local' value={autre} onChange={(e) => setAutre(e.target.value)} />
              </label>
              <button disabled={envoi} onClick={proposer}>
                Envoyer la proposition
              </button>
            </div>
          )}
          <div className={styles.actions}>
            {ouverte && (
              <button className={styles.confirmer} disabled={envoi} onClick={() => agir('confirmer')}>
                {v.statut === 'proposee' ? 'Confirmer l’horaire proposé' : 'Confirmer'}
              </button>
            )}
            <button disabled={envoi} onClick={() => setOuvert(!ouvert)}>
              Proposer un autre horaire
            </button>
            {ouverte && (
              <button className={styles.refuser} disabled={envoi} onClick={() => agir('refuser')}>
                Refuser
              </button>
            )}
            {v.statut === 'confirmee' && (
              <button
                className={styles.refuser}
                disabled={envoi}
                onClick={() => window.confirm('Annuler cette visite ? L’acquéreur sera prévenu par e-mail.') && agir('annuler')}
              >
                Annuler la visite
              </button>
            )}
          </div>
          {erreur && <p className={styles.erreur}>{erreur}</p>}
        </div>
      )}

      <details className={styles.historique}>
        <summary>Historique</summary>
        <ul>
          {(v.historique || []).map((h, k) => (
            <li key={k}>
              {court(h.date)} : {h.texte}
            </li>
          ))}
        </ul>
        <button className={styles.supprimer} onClick={supprimer}>
          Supprimer la demande
        </button>
      </details>
    </div>
  )
}

function Disponibilites() {
  const [r, setR] = useState(null)
  const [etat, setEtat] = useState('')
  const [nouveauJour, setNouveauJour] = useState('')

  useEffect(() => {
    appel('/visite/reglages')
      .then((x) => (x.ok ? x.json() : Promise.reject()))
      .then((d) =>
        setR({
          ...d,
          texte: Object.fromEntries(JOURS.map(([j]) => [j, (d.plages[j] || []).join(', ')])),
        }),
      )
      .catch(() => setEtat('Réglages indisponibles. Reconnectez-vous puis réessayez.'))
  }, [])

  if (!r) return <p className={styles.info}>{etat || 'Chargement des disponibilités…'}</p>

  const maj = (champ) => (e) => setR({ ...r, [champ]: e.target.type === 'checkbox' ? e.target.checked : e.target.value })
  const enregistrer = async () => {
    setEtat('Enregistrement…')
    const plages = Object.fromEntries(
      JOURS.map(([j]) => [
        j,
        (r.texte[j] || '')
          .split(',')
          .map(normaliserPlage)
          .filter(Boolean),
      ]),
    )
    const x = await appel('/visite/reglages', {
      method: 'PUT',
      body: JSON.stringify({ ...r, plages }),
    }).catch(() => null)
    if (x && x.ok) {
      const d = await x.json()
      setR({ ...d, texte: Object.fromEntries(JOURS.map(([j]) => [j, (d.plages[j] || []).join(', ')])) })
      setEtat('Disponibilités enregistrées. Elles s’appliquent tout de suite sur le site.')
    } else setEtat('Enregistrement impossible. Reconnectez-vous puis réessayez.')
  }

  return (
    <div className={styles.reglages}>
      <label className={styles.case}>
        <input type='checkbox' checked={r.actif} onChange={maj('actif')} /> Prise de rendez-vous en ligne active
      </label>
      <div className={styles.grille}>
        <label>
          Durée d’une visite
          <select value={r.duree} onChange={maj('duree')}>
            {[30, 45, 60, 90].map((d) => (
              <option key={d} value={d}>
                {d} minutes
              </option>
            ))}
          </select>
        </label>
        <label>
          Délai minimum avant une visite (heures)
          <input type='number' min='0' max='168' value={r.delaiHeures} onChange={maj('delaiHeures')} />
        </label>
        <label>
          Créneaux ouverts sur (jours)
          <input type='number' min='3' max='90' value={r.horizonJours} onChange={maj('horizonJours')} />
        </label>
      </div>

      <h4>Plages horaires par jour</h4>
      <p className={styles.info}>Exemple : 09:00-12:00, 14:00-18:30. Laissez vide pour un jour sans visite.</p>
      {JOURS.map(([j, nom]) => (
        <label key={j} className={styles.jour}>
          <span>{nom}</span>
          <input
            value={r.texte[j]}
            placeholder='aucune visite'
            onChange={(e) => setR({ ...r, texte: { ...r.texte, [j]: e.target.value } })}
          />
        </label>
      ))}

      <h4>Jours sans visite (congés, salons…)</h4>
      <p className={styles.info}>Les jours fériés sont déjà fermés automatiquement.</p>
      <div className={styles.fermes}>
        {r.joursFermes.map((d) => (
          <span key={d} className={styles.puce}>
            {new Date(`${d}T12:00:00`).toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}
            <button onClick={() => setR({ ...r, joursFermes: r.joursFermes.filter((x) => x !== d) })} aria-label='Retirer'>
              ✕
            </button>
          </span>
        ))}
        <input type='date' value={nouveauJour} onChange={(e) => setNouveauJour(e.target.value)} />
        <button
          onClick={() => {
            if (nouveauJour && !r.joursFermes.includes(nouveauJour)) {
              setR({ ...r, joursFermes: [...r.joursFermes, nouveauJour].sort() })
            }
            setNouveauJour('')
          }}
        >
          Ajouter
        </button>
      </div>

      <div className={styles.actions}>
        <button className={styles.confirmer} onClick={enregistrer}>
          Enregistrer les disponibilités
        </button>
      </div>
      {etat && <p className={styles.info}>{etat}</p>}
    </div>
  )
}

function Visites() {
  const [visites, setVisites] = useState([])
  const [etat, setEtat] = useState('chargement')
  const [filtre, setFiltre] = useState('traiter')
  const [onglet, setOnglet] = useState('demandes')
  const [reload, setReload] = useState(false)

  useEffect(() => {
    appel('/visite/demandes')
      .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
      .then((d) => {
        setVisites(d)
        setEtat('')
      })
      .catch(() => setEtat('erreur'))
  }, [reload])

  const maintenant = new Date()
  const groupes = {
    traiter: visites.filter((v) => ['en_attente', 'proposee'].includes(v.statut)),
    avenir: visites
      .filter((v) => v.statut === 'confirmee' && new Date(v.creneau) >= maintenant)
      .sort((a, b) => new Date(a.creneau) - new Date(b.creneau)),
    passees: visites.filter((v) => !(['en_attente', 'proposee'].includes(v.statut) || (v.statut === 'confirmee' && new Date(v.creneau) >= maintenant))),
    toutes: visites,
  }
  const visibles = groupes[filtre]

  return (
    <div className={styles.container}>
      <h2 className='titlePage'>
        Visites {groupes.traiter.length > 0 && <span className={styles.compteur}>{groupes.traiter.length} à traiter</span>}
      </h2>

      <div className={styles.onglets}>
        <button className={onglet === 'demandes' ? styles.actif : ''} onClick={() => setOnglet('demandes')}>
          Demandes
        </button>
        <button className={onglet === 'dispos' ? styles.actif : ''} onClick={() => setOnglet('dispos')}>
          Mes disponibilités
        </button>
      </div>

      {onglet === 'dispos' && <Disponibilites />}

      {onglet === 'demandes' && (
        <>
          <div className={styles.filtres}>
            {[
              ['traiter', `À traiter (${groupes.traiter.length})`],
              ['avenir', `À venir (${groupes.avenir.length})`],
              ['passees', 'Passées et closes'],
              ['toutes', 'Toutes'],
            ].map(([v, l]) => (
              <button key={v} className={filtre === v ? styles.actif : ''} onClick={() => setFiltre(v)}>
                {l}
              </button>
            ))}
          </div>
          {etat === 'chargement' && <p className={styles.info}>Chargement…</p>}
          {etat === 'erreur' && <p className={styles.info}>Impossible de charger les visites. Reconnectez-vous puis réessayez.</p>}
          {etat === '' && visibles.length === 0 && <p className={styles.info}>Aucune demande ici.</p>}
          {visibles.map((v) => (
            <CarteVisite key={v._id} v={v} recharger={() => setReload(!reload)} />
          ))}
        </>
      )}
    </div>
  )
}

export default Visites
