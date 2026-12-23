import React, { useId } from "react";
import { Button, Field, Icon } from "../ui";
import { DAYS, MAX_INTERVALS, timeLabel } from "./operatingHours";

const CLOSED = { open: false, slots: [] };

export default function HoursEditor({ value, onChange, today, editable, errors }) {
  return <div className="portal-hours-week">
    {DAYS.map(day => <DayHours key={day} day={day} hours={value[day] ?? CLOSED} isToday={day === today}
      editable={editable} error={errors[day]} onChange={hours => onChange({ ...value, [day]: hours })} />)}
  </div>;
}

function DayHours({ day, hours, isToday, editable, error, onChange }) {
  const errorId = useId();
  const slots = hours.slots ?? [];
  function updateTime(index, name, time) {
    onChange({ ...hours, slots: slots.map((slot, i) => i === index ? { ...slot, [name]: time } : slot) });
  }

  const overview = <>
    <span className="portal-hours-day">{day}{isToday && <span className="portal-hours-today">Today</span>}</span>
    <span className="portal-hours-preview">
      {hours.open ? slots.map(({ startTime, endTime }, index) => <span key={index}>
        {timeLabel(startTime)} – {timeLabel(endTime)}
      </span>) : <span className="portal-hours-off">Closed</span>}
      {error && <span className="portal-hours-problem">Check times</span>}
    </span>
  </>;
  if (!editable) return <div className="portal-hours-row portal-hours-summary">{overview}</div>;

  return <details className="portal-hours-row" data-hours-day={day}>
    <summary className="portal-hours-summary">
      {overview}
      <Icon name="chevron" size={17} />
    </summary>
    <div className="portal-hours-editor">
      <label className="portal-hours-toggle">
        <input type="checkbox" checked={hours.open} onChange={event => onChange(event.target.checked
          ? { open: true, slots: [{ startTime: "09:00", endTime: "18:00" }] } : CLOSED)} />
        Open on {day}
      </label>
      {hours.open && <>
        {slots.map((slot, index) => <div key={index} className="portal-hours-slot" role="group" aria-label={`${day} time slot ${index + 1}`}>
          <Field label="Opens at" type="time" value={slot.startTime} onChange={time => updateTime(index, "startTime", time)}
            aria-required aria-describedby={error ? errorId : undefined} />
          <Field label="Closes at" type="time" value={slot.endTime} onChange={time => updateTime(index, "endTime", time)}
            aria-required aria-describedby={error ? errorId : undefined} />
          {slots.length > 1 && <Button type="button" secondary aria-label={`Remove ${day} time slot ${index + 1}`}
            className="portal-hours-remove" onClick={() => onChange({ ...hours, slots: slots.filter((_, i) => i !== index) })}>
            Remove
          </Button>}
        </div>)}
        {error && <p className="portal-hours-problem" id={errorId}>{error}</p>}
        {slots.length < MAX_INTERVALS && <Button type="button" secondary className="portal-hours-add"
          onClick={() => onChange({ ...hours, slots: [...slots, { startTime: "", endTime: "" }] })}>
          <Icon name="plus" size={17} /> Add time slot
        </Button>}
      </>}
    </div>
  </details>;
}
