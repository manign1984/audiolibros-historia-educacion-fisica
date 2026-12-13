import { useContext } from 'react';
import { JourneySections, journeyNumber } from './JourneyHeader.jsx';
import './journey-block-labels.css';

export default function JourneyBlockLabel({ sectionId, className = '' }) {
  const sections = useContext(JourneySections);
  const index = sections.findIndex(([id]) => id === sectionId);
  return <p className={`journey-block-label ${className}`}>{journeyNumber(index)} · {sections[index][1]}</p>;
}
