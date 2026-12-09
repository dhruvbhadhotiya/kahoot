import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

const truncate = (value, max = 16) => {
  const text = String(value ?? '');
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
};

export default function RevealChart({ question, reveal }) {
  if (!reveal?.distribution?.length) {
    return (
      <div className="grid h-56 place-items-center rounded-xl bg-canvas text-sm text-muted">
        No answers were submitted.
      </div>
    );
  }

  const data = reveal.distribution.map((entry) => {
    let label = entry.key;
    if (question?.type === 'SLIDER') {
      label = `${entry.key}${question.slider?.unit ? ` ${question.slider.unit}` : ''}`;
    } else if (question?.options?.length) {
      label = question.options.find((option) => option.id === entry.key)?.text || entry.key;
    }
    return {
      key: entry.key,
      name: truncate(label),
      fullName: label,
      count: entry.count,
      correct: Boolean(entry.isCorrect),
    };
  });

  return (
    <div className="h-60 w-full sm:h-72">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 26, right: 8, left: -18, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#E4DDF2" vertical={false} />
          <XAxis
            dataKey="name"
            interval={0}
            tick={{ fontSize: 11, fill: '#6B6480' }}
            axisLine={{ stroke: '#E4DDF2' }}
            tickLine={false}
          />
          <YAxis
            allowDecimals={false}
            tick={{ fontSize: 11, fill: '#6B6480' }}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip
            cursor={{ fill: 'rgba(70,23,143,0.06)' }}
            formatter={(value) => [`${value} answer${value === 1 ? '' : 's'}`, 'Count']}
            labelFormatter={(_label, payload) => payload?.[0]?.payload?.fullName || _label}
            contentStyle={{ borderRadius: 12, borderColor: '#E4DDF2', fontSize: 12 }}
          />
          <Bar dataKey="count" radius={[6, 6, 0, 0]}>
            <LabelList dataKey="count" position="top" fontSize={12} fill="#1F1235" />
            {data.map((entry) => (
              <Cell key={entry.key} fill={entry.correct ? '#26890C' : '#B9AED6'} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
