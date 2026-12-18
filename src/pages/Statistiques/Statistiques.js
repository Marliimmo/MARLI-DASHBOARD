import React, { useEffect, useState } from 'react'
import Cookies from 'js-cookie'
import styles from './Statistiques.module.scss'

// D'où viennent les demandes envoyées par le site (vendeurs, acquéreurs, visites)
const PERIODES = [
  [30, '30 jours'],
  [90, '3 mois'],
  [365, '12 mois'],
]
const MOIS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.']
const libelleMois = (k) => {
  const [a, m] = k.split('-')
  return `${MOIS[parseInt(m, 10) - 1]} ${a}`
}
const PAGES = {
  '/': 'Accueil',
  '/acheter': 'Acheter',
  '/vendre': 'Vendre',
  '/avis-de-recherche': 'Avis de recherche',
  '/nous-contacter': 'Nous contacter',
  '/immobilier/combien-vaut-mon-bien': 'Combien vaut mon bien ?',
  '/immobilier/estimation-besancon': 'Estimation Besançon',
  '/immobilier/estimation-maiche': 'Estimation Maîche',
  '/immobilier/prix-immobilier-besancon': 'Prix immobilier Besançon',
  '/immobilier/prix-immobilier-maiche': 'Prix immobilier Maîche',
  '/immobilier/biens-vendus': 'Nos biens vendus',
  '/immobilier/besancon': 'Immobilier Besançon',
  '/immobilier/maiche-haut-doubs': 'Immobilier Maîche et Haut-Doubs',
}
const nomPage = (p) => PAGES[p] || (p.startsWith('/bien/') ? `Fiche d’un bien (${p.slice(6)})` : p.startsWith('/articles/') ? 'Un article' : p)

function Barres({ titre, lignes, formater = (x) => x, aide }) {
  const max = Math.max(1, ...lignes.map((l) => l.n))
  return (
    <div className={styles.bloc}>
      <h3>{titre}</h3>
      {aide && <p className={styles.aide}>{aide}</p>}
      {lignes.length === 0 && <p className={styles.aide}>Aucune donnée sur la période.</p>}
      {lignes.map((l) => (
        <div key={l.nom} className={styles.ligne}>
          <span className={styles.nom}>{formater(l.nom)}</span>
          <span className={styles.barre}>
            <span style={{ width: `${(l.n / max) * 100}%` }} />
          </span>
          <span className={styles.n}>{l.n}</span>
        </div>
      ))}
    </div>
  )
}

function Statistiques() {
  const [jours, setJours] = useState(90)
  const [d, setD] = useState(null)
  const [erreur, setErreur] = useState(false)

  useEffect(() => {
    setErreur(false)
    fetch(`${process.env.REACT_APP_API_URL}/form/statistiques?jours=${jours}`, {
      headers: { Authorization: `Bearer ${Cookies.get('_marli_tk_log')}` },
    })
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then(setD)
      .catch(() => setErreur(true))
  }, [jours])

  return (
    <div className={styles.container}>
      <h2 className='titlePage'>Statistiques des demandes</h2>
      <div className={styles.periodes}>
        {PERIODES.map(([j, l]) => (
          <button key={j} className={j === jours ? styles.actif : ''} onClick={() => setJours(j)}>
            {l}
          </button>
        ))}
      </div>

      {erreur && <p className={styles.aide}>Statistiques indisponibles. Reconnectez-vous puis réessayez.</p>}
      {!d && !erreur && <p className={styles.aide}>Chargement…</p>}

      {d && (
        <>
          <div className={styles.chiffres}>
            <div>
              <strong>{d.total}</strong>
              <span>demandes reçues</span>
            </div>
            <div>
              <strong>{d.vendeurs}</strong>
              <span>demandes de vendeurs</span>
            </div>
            <div>
              <strong>{d.parFormulaire.find((f) => f.nom === 'Demande de visite')?.n || 0}</strong>
              <span>demandes de visite</span>
            </div>
          </div>
          {d.suivies < d.total && (
            <p className={styles.aide}>
              {d.total - d.suivies} demande{d.total - d.suivies > 1 ? 's' : ''} reçue{d.total - d.suivies > 1 ? 's' : ''} avant la mise en
              place du suivi (18 décembre 2026) : {d.total - d.suivies > 1 ? 'leur' : 'son'} origine n’est pas connue.
            </p>
          )}
          <div className={styles.grille}>
            <Barres
              titre='D’où viennent les visiteurs'
              lignes={d.parCanal}
              aide='Site d’où venait le visiteur quand il est arrivé sur marli-immobilier.com.'
            />
            <Barres titre='Par formulaire' lignes={d.parFormulaire} />
            <Barres
              titre='Page d’arrivée sur le site'
              lignes={d.parArrivee}
              formater={nomPage}
              aide='Première page vue par le visiteur avant d’envoyer sa demande.'
            />
            <Barres titre='Par mois' lignes={d.parMois} formater={libelleMois} />
          </div>
        </>
      )}
    </div>
  )
}

export default Statistiques
