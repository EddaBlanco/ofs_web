import { Component } from '@angular/core';
import { Proyectos } from '../../components/proyectos/proyectos';

@Component({
  selector: 'app-proyectos-page',
  imports: [Proyectos],
  templateUrl: './proyectos.html',
  styleUrl: './proyectos.scss'
})
export class ProyectosPage {}
