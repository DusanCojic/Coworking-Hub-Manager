import { Component, OnInit } from '@angular/core';
import { BaseChartDirective } from 'ng2-charts';
import { ChartConfiguration } from 'chart.js';
import { StatsService } from '../../services/stats.service';

@Component({
  selector: 'app-admin-stats',
  standalone: true,
  imports: [BaseChartDirective],
  templateUrl: './admin-stats.html',
  styleUrl: './admin-stats.css'
})
export class AdminStatsComponent implements OnInit {
  errorMessage = '';

  popularityData: ChartConfiguration<'bar'>['data'] = {
    labels: [],
    datasets: [
      {
        data: [],
        label: 'Rezervacije'
      },
      {
        data: [],
        label: 'Lajkovi'
      },
      {
        data: [],
        label: 'Dislajkovi'
      }
    ]
  };

  popularityOptions: ChartConfiguration<'bar'>['options'] = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        display: true
      }
    }
  };

  revenueData: ChartConfiguration<'bar'>['data'] = {
    labels: [],
    datasets: [
      {
        data: [],
        label: 'Prihod'
      }
    ]
  };

  revenueOptions: ChartConfiguration<'bar'>['options'] = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        display: true
      }
    }
  };

  constructor(private statsService: StatsService) {}

  ngOnInit(): void {
    this.loadPopularity();
    this.loadRevenue();
  }

  private loadPopularity(): void {
    this.statsService.getPopularity().subscribe({
      next: (stats) => {
        this.popularityData = {
          labels: stats.map((item) => item.name),
          datasets: [
            {
              data: stats.map((item) => item.reservations),
              label: 'Rezervacije'
            },
            {
              data: stats.map((item) => item.likes),
              label: 'Lajkovi'
            },
            {
              data: stats.map((item) => item.dislikes),
              label: 'Dislajkovi'
            }
          ]
        };
      },
      error: (err) => {
        this.errorMessage = err.error?.message || 'Greška pri učitavanju statistike popularnosti.';
      }
    });
  }

  private loadRevenue(): void {
    this.statsService.getRevenue().subscribe({
      next: (stats) => {
        this.revenueData = {
          labels: stats.map((item) => item.name),
          datasets: [
            {
              data: stats.map((item) => item.revenue),
              label: 'Prihod'
            }
          ]
        };
      },
      error: (err) => {
        this.errorMessage = err.error?.message || 'Greška pri učitavanju statistike prihoda.';
      }
    });
  }
}
