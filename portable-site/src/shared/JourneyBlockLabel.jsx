import { useContext } from 'react';
import { JourneySections } from './JourneyHeader.jsx';
import './journey-block-labels.css';

export default function JourneyBlockLabel({ sectionId, className = '' }) {
  const sections = useContext(JourneySections);
  const index = sections.findIndex(([id]) => id === sectionId);
  return <p className={`journey-block-label ${className}`}>{String(index + 1).padStart(2, '0')} · {sections[index][1]}</p>;
}
