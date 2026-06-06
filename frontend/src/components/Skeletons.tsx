import React from 'react';

export const MetricSkeleton: React.FC = () => {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
      {[1, 2, 3, 4, 5].map((i) => (
        <div key={i} className="animate-pulse rounded-xl border border-border bg-card p-6 shadow-sm">
          <div className="h-4 w-20 rounded bg-muted-foreground/20 mb-3"></div>
          <div className="h-8 w-12 rounded bg-muted-foreground/20"></div>
        </div>
      ))}
    </div>
  );
};

export const TableSkeleton: React.FC = () => {
  return (
    <div className="w-full animate-pulse border border-border bg-card rounded-xl shadow-sm p-6 space-y-4">
      <div className="flex items-center justify-between pb-4 border-b border-border">
        <div className="h-6 w-1/4 rounded bg-muted-foreground/20"></div>
        <div className="h-8 w-24 rounded bg-muted-foreground/20"></div>
      </div>
      {[1, 2, 3, 4, 5].map((i) => (
        <div key={i} className="flex items-center space-x-4 py-3 border-b border-border last:border-0">
          <div className="h-4 w-4 rounded bg-muted-foreground/20"></div>
          <div className="h-4 w-1/3 rounded bg-muted-foreground/20"></div>
          <div className="h-4 w-12 rounded bg-muted-foreground/20"></div>
          <div className="h-4 w-16 rounded bg-muted-foreground/20 ml-auto"></div>
        </div>
      ))}
    </div>
  );
};

export const ChartSkeleton: React.FC = () => {
  return (
    <div className="w-full h-80 animate-pulse border border-border bg-card rounded-xl shadow-sm p-6 flex flex-col justify-between">
      <div className="h-4 w-1/3 rounded bg-muted-foreground/20 mb-4"></div>
      <div className="flex items-end space-x-4 h-full">
        {[40, 60, 20, 80, 50, 90, 70].map((h, i) => (
          <div
            key={i}
            style={{ height: `${h}%` }}
            className="flex-1 bg-muted-foreground/10 rounded-t"
          ></div>
        ))}
      </div>
    </div>
  );
};
