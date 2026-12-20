/** In-world readable documents. Each zone gets its own media with its own version of events. */
export interface DocDef {
  id: string;
  title: string;
  date?: string;
  sections: [string, string[]][];
  /** Information learned by reading it, with how trustworthy the source is. */
  learns?: { id: string; source: string; reliability: number }[];
}

export const DOCUMENTS: Record<string, DocDef> = {
  courier_gridlock: {
    id: 'courier_gridlock',
    title: 'THE GRIDLOCK COURIER',
    date: 'Evening edition - Zone Gridlock - 2 credits',
    sections: [
      [
        'NINTH STREET CLOSED FOR PAVEMENT WORKS',
        [
          'The Zone Roads Office announces that Ninth Street will be closed to all traffic from this evening for routine pavement repairs. Citizens are asked to use the tram interchange. The Office thanks residents for their patience.',
        ],
      ],
      [
        'ZONE BALANCE REMAINS EXCELLENT',
        [
          'The Ministry of Stability reports that the national balance index stands at 99.4 for the fourth consecutive quarter. "Every zone does its part," said a ministry spokesman. "That is why every zone is safe."',
        ],
      ],
      [
        'RATION DAY MOVES TO FRIDAY',
        ['Ration day has been moved to Friday. Bring your zone card. No card, no ration. Queues will be orderly.'],
      ],
      [
        'REMINDER',
        ['Movement outside your assigned zone requires Form Z-9 countersigned by your block warden. Unauthorised movement is a matter for the Security Bureau.'],
      ],
    ],
    learns: [{ id: 'doc_courier_ninth', source: 'The Gridlock Courier (state paper)', reliability: 0.35 }],
  },
};
