interface KpiProps {
  label: string
  value: string
  delta?: string
  sparkHtml?: string
}

export default function Kpi({ label, value, delta, sparkHtml }: KpiProps) {
  const isLong = value.replace(/<[^>]+>/g, '').length > 10
  return (
    <div className="kpi">
      <div className="l">{label}</div>
      <div
        className={`v${isLong ? ' long' : ''}`}
        dangerouslySetInnerHTML={{ __html: value.replace(/^(−?)US\$ /, '$1<small>US$</small> ') }}
      />
      {delta && <div className="ds" dangerouslySetInnerHTML={{ __html: delta }} />}
      {sparkHtml && <div dangerouslySetInnerHTML={{ __html: sparkHtml }} />}
    </div>
  )
}
